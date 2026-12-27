'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { Camera, Video, X, Loader2, Check, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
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
      if (done > 0) toast.success(`${done} file(s) added`);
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
      className={cn('space-y-6', dragActive && 'ring-2 ring-accent')}
    >
      {/* Drop Zone */}
      <div
        className={cn(
          'relative rounded-[12px] border-2 border-dashed p-8 text-center transition-colors',
          dragActive
            ? 'border-accent bg-accent/5'
            : 'border-border hover:border-accent/50'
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
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-2">
            <Camera className="h-8 w-8 text-muted" />
            <Video className="h-8 w-8 text-muted" />
          </div>
          <p className="text-sm text-muted">
            <span className="sm:hidden">Tap to choose photos &amp; videos</span>
            <span className="hidden sm:inline">Click or drag photos &amp; videos here</span>
          </p>
          <p className="text-xs text-muted">
            Photos: at least 2, up to 50MB each (we shrink them for you). Video: optional, up to 30 seconds and 25MB — trim a long clip before adding it.
          </p>
        </div>
        {isProcessing && (
          <div className="absolute top-4 right-4 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing...
          </div>
        )}
      </div>

      {/* On phones, a direct way to shoot proof photos at the spot */}
      <label
        htmlFor="camera-input"
        className={cn(
          'flex w-full items-center justify-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition-colors hover:bg-accent/5 sm:hidden',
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

      {/* Data Usage */}
      <div className="rounded-lg bg-secondary p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-accent" />
            <span className="text-sm font-medium">
              This will use about <strong>{totalDataMB.toFixed(2)} MB</strong> of data
            </span>
          </div>
          <Badge variant="secondary" className="text-xs">
            {filesWithPreview.length} file(s)
          </Badge>
        </div>
        <Progress value={Math.min(totalDataMB * 10, 100)} className="mt-2 h-1.5" />
        <p className="mt-1 text-xs text-muted">
          {imageCount} photo(s), {videoCount} video(s) •{' '}
          {filesWithPreview.reduce((sum, f) => sum + f.originalSize, 0) > 0
            ? `Original: ${formatBytes(filesWithPreview.reduce((sum, f) => sum + f.originalSize, 0))}`
            : 'No files'}
        </p>
      </div>

      {/* File Previews */}
      {filesWithPreview.length > 0 && (
        <div className="space-y-3">
          <Label className="text-sm font-medium">Selected files</Label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filesWithPreview.map((file, index) => (
              <div
                key={file.id}
                className={cn(
                  'relative rounded-[12px] border bg-surface p-3 transition-colors',
                  file.status === 'error' && 'border-destructive'
                )}
              >
                {/* Thumbnail */}
                <div className="aspect-square rounded-[8px] overflow-hidden bg-secondary">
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
                  <div className="absolute inset-0 flex items-center justify-center rounded-[8px] bg-black/50">
                    <Loader2 className="h-6 w-6 text-white animate-spin" />
                  </div>
                )}
                {file.status === 'error' && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-[8px] bg-destructive/90">
                    <AlertCircle className="h-6 w-6 text-destructive-foreground" />
                  </div>
                )}
                {file.status === 'done' && (
                  <div className="absolute top-2 left-2 rounded-full bg-surface/90 p-0.5">
                    <Check className="h-4 w-4 text-green-500" />
                  </div>
                )}

                {/* File info */}
                <div className="mt-2 min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span>
                      {file.type === 'image' ? '📷' : '🎥'}{' '}
                      {file.status === 'pending'
                        ? 'Compressing...'
                        : file.status === 'error'
                        ? 'Error'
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
                  className="absolute top-2 right-2 rounded-full p-1 text-muted hover:text-destructive hover:bg-destructive/10"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Helper text */}
      <p className="text-sm text-muted">
        Photo proof helps us verify your spot before it goes live.
      </p>

      {/* Video helper */}
      <p className="text-sm text-muted">
        A short clip helps us verify faster, but it is optional.
      </p>

      {/* Errors */}
      {hasErrors && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          Some files have errors. Please remove or replace them.
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-wrap justify-between gap-3 pt-4">
        <button
          type="button"
          onClick={onBack}
          disabled={disabled || isProcessing}
          className="inline-flex items-center justify-center rounded-full border px-6 py-3 text-sm font-semibold transition-colors hover:bg-accent/5"
        >
          Back
        </button>
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={disabled || isProcessing || !canSubmit}
            className="inline-flex items-center justify-center rounded-full border px-6 py-3 text-sm font-semibold transition-colors hover:bg-accent/5"
          >
            Save and send later
          </button>
          <button
            type="button"
            onClick={() => {
              if (canSubmit) onNext();
            }}
            disabled={disabled || isProcessing || !canSubmit}
            className="inline-flex items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      </div>
    </form>
  );
}