'use client';

/**
 * Browser-side file compression utilities for the Add Spot flow.
 * Compresses images and prepares videos before they are uploaded on submit.
 */

export interface CompressedFileResult {
  name: string;
  originalSize: number;
  compressedSize: number;
  /** The bytes to upload: a resized JPEG for images, the original file for video. */
  blob: Blob;
  /** Content type of `blob`, so the upload is not mislabelled. */
  mimeType: string;
  thumbnail: string; // base64 data URL, max 200px — preview only, never uploaded
  type: 'image' | 'video';
  duration?: number; // for video, in seconds
}

/**
 * Phones don't always fill in File.type: Android often leaves it empty for
 * photos coming from Google Photos or a cloud folder, and some browsers give
 * HEIC photos no type at all. Fall back to the extension so those photos are
 * not rejected as "unsupported".
 */
const EXTENSION_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
};

export function resolveMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TYPES[ext] ?? '';
}

export function isImageFile(file: File): boolean {
  return resolveMimeType(file).startsWith('image/');
}

export function isVideoFile(file: File): boolean {
  return resolveMimeType(file).startsWith('video/');
}

const HEIC_HELP =
  "This photo is in HEIC format, which this browser can't open. Pick a JPEG instead, or on iPhone set Settings > Camera > Formats to Most Compatible.";

/**
 * Decode an image without turning it into a base64 data URL first. A 12MP
 * phone photo as a data URL is tens of MB of string, which is enough to make
 * mobile Safari and low-end Android phones kill the tab or fail silently.
 */
async function decodeImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Older Safari rejects the options bag or the format; try <img> next.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('decode failed'));
      img.src = url;
    });
    return img;
  } catch {
    const type = resolveMimeType(file);
    if (type === 'image/heic' || type === 'image/heif') {
      throw new Error(HEIC_HELP);
    }
    throw new Error("Couldn't read this photo. Try a different one.");
  } finally {
    // Safe once drawn or failed; the decoded image keeps its own pixels.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * Compress an image file:
 * - Resize to max 1600px on longest side
 * - JPEG quality 0.8
 * - Generate 200px thumbnail (base64)
 */
export async function compressImage(file: File): Promise<CompressedFileResult> {
  const img = await decodeImage(file);

  const maxDimension = 1600;
  let { width, height } = img;
  if (!width || !height) throw new Error("Couldn't read this photo. Try a different one.");
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get canvas context');
  // PNGs with transparency would turn black as JPEG; give them a white base.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const thumbScale = Math.min(1, 200 / Math.max(width, height));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(width * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(height * thumbScale));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (!thumbCtx) throw new Error('Failed to get thumbnail canvas context');
  thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  const thumbnail = thumbCanvas.toDataURL('image/jpeg', 0.7);

  if ('close' in img && typeof img.close === 'function') img.close();

  // The 1600px render is what gets uploaded. toBlob gives real bytes, so
  // compressedSize is the true size rather than an estimate.
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.8)
  );
  // Free the canvas memory straight away; iOS caps total canvas memory per tab.
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('Failed to compress image');

  return {
    name: file.name,
    originalSize: file.size,
    compressedSize: blob.size,
    blob,
    mimeType: 'image/jpeg',
    thumbnail,
    type: 'image',
  };
}

/**
 * Process a video file:
 * - Validate max 30s duration
 * - Validate max 25MB
 * - Generate poster thumbnail (first frame, 200px)
 * - No actual compression (video compression in browser is complex)
 */
export async function processVideo(file: File): Promise<CompressedFileResult> {
  const maxSize = 25 * 1024 * 1024; // 25MB
  if (file.size > maxSize) {
    throw new Error(`Video must be 25MB or less. Current size: ${formatBytes(file.size)}`);
  }

  const video = document.createElement('video');
  // iOS Safari won't load frames for an off-screen video without these, and
  // with preload="metadata" it never fires "seeked". That used to leave the
  // picker stuck on "Processing..." for good.
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.preload = 'auto';

  const objectUrl = URL.createObjectURL(file);
  const cleanup = () => {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  };

  try {
    // 1. Duration
    let duration = await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Couldn't read this video. Try an MP4 or a shorter clip.")),
        15000
      );
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve(video.duration);
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("This video format isn't supported by your browser. Try an MP4."));
      };
      video.src = objectUrl;
    });

    // Clips recorded in the browser (and some Android ones) report Infinity
    // until the player has looked at the end. Seek far past it to learn the
    // real length. The database needs a length for every video.
    if (!Number.isFinite(duration) || duration <= 0) {
      duration = await new Promise<number>((resolve) => {
        const timer = setTimeout(() => resolve(video.duration), 5000);
        const done = () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            clearTimeout(timer);
            video.ondurationchange = null;
            video.ontimeupdate = null;
            resolve(video.duration);
          }
        };
        video.ondurationchange = done;
        video.ontimeupdate = done;
        video.currentTime = 1e101;
      });
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("Couldn't tell how long this video is. Try an MP4 instead.");
    }

    if (duration > 30) {
      throw new Error(`Video must be 30 seconds or less. Current duration: ${duration.toFixed(1)}s`);
    }

    // 2. Poster frame. Nice to have, never a reason to fail: if the phone
    // won't give us a frame we show a video icon instead.
    const thumbnail = await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve(''), 5000);
      video.onseeked = () => {
        clearTimeout(timer);
        try {
          const w = video.videoWidth;
          const h = video.videoHeight;
          if (!w || !h) return resolve('');
          const scale = Math.min(1, 200 / Math.max(w, h));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * scale));
          c.height = Math.max(1, Math.round(h * scale));
          const ctx = c.getContext('2d');
          if (!ctx) return resolve('');
          ctx.drawImage(video, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.7));
        } catch {
          resolve('');
        }
      };
      video.onerror = () => {
        clearTimeout(timer);
        resolve('');
      };
      video.currentTime = Math.min(0.1, duration / 2);
    });

    return {
      name: file.name,
      originalSize: file.size,
      compressedSize: file.size, // No actual video compression in browser
      blob: file, // the real video; the poster frame is preview only
      mimeType: resolveMimeType(file) || 'video/mp4',
      thumbnail,
      type: 'video',
      // Whole seconds, and never 0: a half-second clip is still a video.
      duration: Math.max(1, Math.round(duration)),
    };
  } finally {
    cleanup();
  }
}

export type ProcessedFile =
  | { file: File; ok: true; result: CompressedFileResult }
  | { file: File; ok: false; error: string };

/**
 * Process files one by one. Each file succeeds or fails on its own, so one
 * unreadable photo no longer throws away every other photo picked with it.
 */
export async function processFiles(files: File[]): Promise<ProcessedFile[]> {
  const out: ProcessedFile[] = [];
  for (const file of files) {
    try {
      if (isImageFile(file)) {
        out.push({ file, ok: true, result: await compressImage(file) });
      } else if (isVideoFile(file)) {
        out.push({ file, ok: true, result: await processVideo(file) });
      } else {
        out.push({ file, ok: false, error: 'Unsupported file type' });
      }
    } catch (error) {
      out.push({
        file,
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to process file',
      });
    }
  }
  return out;
}

/**
 * Calculate total data size in MB
 */
// Only the size is read, so anything carrying one works: a processed result,
// a picker entry, or a SubmissionFile restored from a draft.
export function calculateTotalDataMB(files: { compressedSize: number }[]): number {
  const totalBytes = files.reduce((sum, f) => sum + f.compressedSize, 0);
  return Math.round((totalBytes / (1024 * 1024)) * 100) / 100; // Round to 2 decimal places
}

/**
 * Format bytes as human-readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): string | null {
  if (!isImageFile(file)) {
    return 'File must be an image';
  }
  const maxSize = 50 * 1024 * 1024; // 50MB original
  if (file.size > maxSize) {
    return `Image must be 50MB or less. Current size: ${formatBytes(file.size)}`;
  }
  return null;
}

/**
 * Validate video file
 */
export function validateVideoFile(file: File): string | null {
  if (!isVideoFile(file)) {
    return 'File must be a video';
  }
  const maxSize = 25 * 1024 * 1024; // 25MB
  if (file.size > maxSize) {
    return `Video must be 25MB or less. Current size: ${formatBytes(file.size)}`;
  }
  return null;
}

/**
 * Validate a batch of picked files.
 *
 * The "at least 2 photos" rule is NOT checked here: on a phone people often
 * add photos one at a time (always, when using the camera), and flagging each
 * single pick as an error made it look like the upload had failed. Step 3
 * checks the total instead.
 */
export function validateFiles(
  files: FileList | File[],
  existingVideoCount = 0
): { valid: File[]; errors: string[] } {
  const valid: File[] = [];
  const errors: string[] = [];
  let videoCount = existingVideoCount;

  for (const file of Array.from(files)) {
    if (isImageFile(file)) {
      const error = validateImageFile(file);
      if (error) errors.push(`${file.name}: ${error}`);
      else valid.push(file);
    } else if (isVideoFile(file)) {
      const error = validateVideoFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
      } else if (videoCount >= 1) {
        errors.push(`${file.name}: Only 1 video is allowed`);
      } else {
        valid.push(file);
        videoCount++;
      }
    } else {
      errors.push(`${file.name || 'File'}: Unsupported file type`);
    }
  }

  return { valid, errors };
}
