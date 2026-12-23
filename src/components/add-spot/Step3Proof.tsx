'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { Camera, Video, X, Loader2, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  processFiles,
  validateFiles,
  isVideoFile,
  resolveMimeType,
  calculateTotalDataMB,
  formatBytes,
  CompressedFileResult,
} from './FileCompression';
import { SubmissionFile } from '@/types';
import { toast } from 'sonner';

/**
 * A file in the picker. The upload bytes are optional here, unlike on
 * CompressedFileResult: a file restored from a saved draft has been through
 * JSON and only its thumbnail survives.
 */
interface FileWithPreview extends Omit<CompressedFileResult, 'blob' | 'mimeType'> {
  /**
   * Stable key for matching a processed result back to its entry. Matching by
   * name broke on iPhones, where every photo is called "image.jpg": adding a
   * second photo overwrote the first.
   */
  id: string;
  blob?: Blob;
  mimeType?: string;
  preview: string; // object URL for preview
  status: 'pending' | 'compressing' | 'done' | 'error';
  error?: string;
}

const step3Schema = z.object({
  // The hint promises "Photos: min 2. Video: optional", so count photos rather
  // than files — a photo plus a video used to satisfy this.
  files: z
    .array(z.any())
    .refine(
      (files) => files.filter((f) => f?.type === 'image').length >= 2,
      'Add at least 2 photos. A video is optional and does not count towards this.'
    ),
});

type Step3Data = z.infer<typeof step3Schema>;

let idCounter = 0;
function newId(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

interface Step3ProofProps {
  formData: {
    files: SubmissionFile[];
    totalDataMB: number;
  };
  onChange: (data: { files: SubmissionFile[]; totalDataMB: number }) => void;
  onBack: () => void;
  onSaveDraft: () => void;
  onNext: () => void;
  disabled?: boolean;
}

export default function Step3Proof({
  formData,
  onChange,
  onBack,
  onSaveDraft,
  onNext,
  disabled = false,
}: Step3ProofProps) {
  const [filesWithPreview, setFilesWithPreview] = useState<FileWithPreview[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const form = useForm<Step3Data>({
    resolver: zodResolver(step3Schema),
    defaultValues: { files: [] },
    mode: 'onChange',
  });

  // Convert existing SubmissionFile to FileWithPreview for display
  const syncExistingFiles = useCallback(() => {
    if (formData.files.length > 0 && filesWithPreview.length === 0) {
      const existing: FileWithPreview[] = formData.files.map((f) => {
        // A draft saved by an older version, or on a browser that would not
        // store files, has only the preview left: say so instead of letting
        // it fail at the last step.
        const hasBytes = f.blob instanceof Blob;
        return {
          ...f,
          id: newId(),
          preview: f.thumbnail, // use thumbnail as preview
          status: hasBytes ? ('done' as const) : ('error' as const),
          error: hasBytes ? undefined : 'This file needs adding again. Remove it and pick it once more.',
        };
      });
      setFilesWithPreview(existing);
    }
  }, [formData.files, filesWithPreview.length]);

  // Update parent with compressed file metadata
  const updateParent = useCallback(
    (files: FileWithPreview[]) => {
      const submissionFiles: SubmissionFile[] = files.map((f) => ({
        name: f.name,
        originalSize: f.originalSize,
        compressedSize: f.compressedSize,
        // Carry the real bytes through: without these the submit step has only
        // the 200px preview to upload.
        blob: f.blob,
        mimeType: f.mimeType,
        thumbnail: f.thumbnail,
        type: f.type,
        duration: f.duration,
      }));
      const totalDataMB = calculateTotalDataMB(submissionFiles);
      onChange({ files: submissionFiles, totalDataMB });
    },
    [onChange]
  );

  // Push the picker's contents up whenever they change. Previously only
  // removeFile did this, so adding photos never reached the wizard and the
  // review step always said 0 files.
  useEffect(() => {
    updateParent(filesWithPreview);
  }, [filesWithPreview, updateParent]);

  // Restore a saved draft's files into the picker on first render.
  useEffect(() => {
    syncExistingFiles();
    // Runs once; syncExistingFiles no-ops unless the picker is still empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Process new files
  const handleFiles = async (newFiles: File[]) => {
    const existingVideos = filesWithPreview.filter((f) => f.type === 'video').length;
    const { valid, errors } = validateFiles(newFiles, existingVideos);

    if (errors.length > 0) {
      errors.forEach((e) => toast.error(e));
    }

    if (valid.length === 0) return;

    setIsProcessing(true);

    // Add files with pending status
    const pendingFiles: FileWithPreview[] = valid.map((file) => ({
      id: newId(),
      name: file.name,
      originalSize: file.size,
      compressedSize: 0,
      // Replaced by the processed result; the original stands in until then.
      blob: file,
      mimeType: resolveMimeType(file),
      thumbnail: '',
      type: isVideoFile(file) ? 'video' : 'image',
      preview: '',
      status: 'pending',
    }));
    const idFor = new Map(valid.map((file, i) => [file, pendingFiles[i].id]));

    setFilesWithPreview((prev) => [...prev, ...pendingFiles]);

    try {
      const results = await processFiles(valid);
      const byId = new Map(results.map((r) => [idFor.get(r.file), r]));

      setFilesWithPreview((prev) =>
        prev.map((pf) => {
          const r = byId.get(pf.id);
          if (!r) return pf;
          return r.ok
            ? { ...pf, ...r.result, status: 'done' }
            : { ...pf, blob: undefined, status: 'error', error: r.error };
        })
      );

      const done = results.filter((r) => r.ok).length;
      const failed = results.filter((r) => !r.ok);
      if (done > 0) toast.success(done === 1 ? '1 file added' : `${done} files added`);
      failed.forEach((r) => {
        if (!r.ok) toast.error(`${r.file.name}: ${r.error}`);
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Remove file
  const removeFile = (index: number) => {
    setFilesWithPreview((prev) => {
      const file = prev[index];
      if (file?.preview?.startsWith('blob:')) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  // Handle drag and drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      void handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Copy before clearing: the FileList is live and empties with the value.
    const picked = e.target.files ? Array.from(e.target.files) : [];
    // Clear so picking (or shooting) a photo with the same name fires again.
    e.target.value = '';
    if (picked.length > 0) void handleFiles(picked);
  };

  const totalDataMB = calculateTotalDataMB(filesWithPreview);

  const originalSize = filesWithPreview.reduce((sum, f) => sum + f.originalSize, 0);
  const imageCount = filesWithPreview.filter((f) => f.type === 'image').length;
  const videoCount = filesWithPreview.filter((f) => f.type === 'video').length;
  const hasErrors = filesWithPreview.some((f) => f.status === 'error');
  const canSubmit = imageCount >= 2 && !hasErrors && !isProcessing;

  return (
    <form
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      className="space-y-6"
    >
      {/* Drop Zone */}
      <div
        className={cn(
          'relative rounded-[28px] border-2 border-dashed px-6 py-12 text-center transition-colors',
          dragActive
            ? 'border-foreground bg-secondary'
            : 'border-foreground/25 hover:border-foreground/60'
        )}
      >
        {/* The invisible input covers the whole zone, so a tap lands on it
            directly. There used to be an onClick here that also called
            input.click(); on phones that opened the picker twice, and iOS
            Safari and some Android browsers then dropped the chosen photos. */}
        <input
          id="file-input"
          type="file"
          accept="image/*,video/*,.heic,.heif"
          multiple
          onChange={handleInputChange}
          disabled={disabled || isProcessing}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="pointer-events-none flex flex-col items-center">
          <Camera className="h-8 w-8" aria-hidden="true" />
          <p className="mt-3 font-display text-xl font-bold">
            <span className="sm:hidden">Choose photos and videos</span>
            <span className="hidden sm:inline">Drop photos and videos here, or click to choose</span>
          </p>
          <p className="mt-1 max-w-md text-[15px] text-muted">
            At least 2 photos, so we can check the spot is real. We shrink them for you. A video is
            optional: up to 30 seconds and 25MB.
          </p>
        </div>
        {isProcessing && (
          <div className="absolute top-4 right-4 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing…
          </div>
        )}
      </div>

      {/* On phones, a direct way to shoot proof photos at the spot */}
      <label
        htmlFor="camera-input"
        className={cn(
          'flex w-full items-center justify-center gap-2 min-h-[48px] rounded-full border border-foreground/25 px-6 text-sm font-semibold sm:hidden',
          (disabled || isProcessing) && 'pointer-events-none opacity-50'
        )}
      >
        <Camera className="h-4 w-4" />
        Take a photo
        <input
          id="camera-input"
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleInputChange}
          disabled={disabled || isProcessing}
          className="sr-only"
        />
      </label>

      {/* File Previews */}
      {filesWithPreview.length > 0 && (
        <div className="space-y-3">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]" aria-live="polite">
            <span className="font-semibold">
              {imageCount} photo{imageCount === 1 ? '' : 's'}
              {videoCount > 0 && `, ${videoCount} video${videoCount === 1 ? '' : 's'}`}
              {imageCount < 2 && (
                <span className="font-normal text-muted">, add {2 - imageCount} more</span>
              )}
            </span>
            <span className="text-muted">
              Sending uses about {totalDataMB.toFixed(2)} MB of data
              {originalSize > 0 && ` (was ${formatBytes(originalSize)})`}
            </span>
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
            {filesWithPreview.map((file, index) => (
              <div
                key={file.id}
                className="relative"
              >
                {/* Thumbnail */}
                <div
                  className={cn(
                    'relative aspect-square overflow-hidden rounded-[20px] bg-secondary',
                    file.status === 'error' && 'ring-2 ring-destructive'
                  )}
                >
                  {file.thumbnail ? (
                    <Image
                      src={file.thumbnail}
                      alt={file.name || 'Uploaded proof'}
                      width={320}
                      height={320}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      {file.type === 'video' ? (
                        <Video className="h-8 w-8 text-muted" />
                      ) : (
                        <ImageIcon className="h-8 w-8 text-muted" />
                      )}
                    </div>
                  )}
                </div>

                {/* Status overlay */}
                {(file.status === 'pending' || file.status === 'compressing') && (
                  <div className="absolute inset-x-0 top-0 flex aspect-square items-center justify-center rounded-[20px] bg-black/50">
                    <Loader2 className="h-6 w-6 text-white animate-spin" />
                  </div>
                )}
                {file.status === 'error' && (
                  <div className="absolute inset-x-0 top-0 flex aspect-square items-center justify-center rounded-[20px] bg-destructive/90">
                    <AlertCircle className="h-6 w-6 text-destructive-foreground" />
                  </div>
                )}

                {/* File info */}
                <div className="mt-2 min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span>
                                            {file.status === 'pending'
                        ? 'Shrinking…'
                        : file.status === 'error'
                        ? 'Problem'
                        : `Saved ${formatBytes(file.originalSize - file.compressedSize)}`}
                    </span>
                    {file.type === 'video' && file.duration && (
                      <span>{file.duration}s</span>
                    )}
                  </div>
                  {file.error && (
                    <p className="mt-1 text-xs text-destructive">{file.error}</p>
                  )}
                </div>

                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  disabled={disabled || isProcessing}
                  className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Errors */}
      {hasErrors && (
        <div className="rounded-[16px] bg-destructive/10 p-4 text-[15px]">
          Some files have problems. Remove or replace them to go on.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={onBack} disabled={disabled || isProcessing}>
          Back
        </Button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onSaveDraft}
            disabled={disabled || isProcessing || !canSubmit}
          >
            Save and send later
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={() => {
              if (canSubmit) onNext();
            }}
            disabled={disabled || isProcessing || !canSubmit}
          >
            Next: review
          </Button>
        </div>
      </div>
    </form>
  );
}
