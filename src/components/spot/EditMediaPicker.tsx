'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Camera, ImagePlus, Loader2, Video, X, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  processFiles,
  validateFiles,
  isVideoFile,
  formatBytes,
  type CompressedFileResult,
} from '@/components/add-spot/FileCompression';
import { EDIT_MEDIA_LIMITS } from '@/lib/edit-requests';

export interface EditMediaItem {
  id: string;
  name: string;
  kind: 'image' | 'video';
  status: 'processing' | 'done' | 'error';
  result?: CompressedFileResult;
  error?: string;
}

let counter = 0;
const newId = () => `m${Date.now().toString(36)}${(counter += 1)}`;

/**
 * Photos and an optional clip for an edit suggestion. Uses the same
 * phone-safe processing as Add Spot: photos are shrunk to 1600px JPEG in the
 * browser, so a suggestion costs little data on a mobile plan.
 */
export default function EditMediaPicker({
  items,
  onChange,
  disabled = false,
}: {
  items: EditMediaItem[];
  onChange: (update: (current: EditMediaItem[]) => EditMediaItem[]) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const photos = items.filter((i) => i.kind === 'image').length;
  const videos = items.filter((i) => i.kind === 'video').length;
  const full = photos >= EDIT_MEDIA_LIMITS.photos && videos >= EDIT_MEDIA_LIMITS.videos;

  async function addFiles(picked: File[]) {
    const { valid, errors } = validateFiles(picked, videos);
    errors.forEach((e) => toast.error(e));

    // Respect the photo cap without throwing away the whole pick.
    let room = EDIT_MEDIA_LIMITS.photos - photos;
    const accepted = valid.filter((file) => {
      if (isVideoFile(file)) return true;
      if (room > 0) {
        room -= 1;
        return true;
      }
      return false;
    });
    if (accepted.length < valid.length) {
      toast.error(`Up to ${EDIT_MEDIA_LIMITS.photos} photos per suggestion`);
    }
    if (accepted.length === 0) return;

    const pending: EditMediaItem[] = accepted.map((file) => ({
      id: newId(),
      name: file.name,
      kind: isVideoFile(file) ? 'video' : 'image',
      status: 'processing',
    }));
    const idFor = new Map(accepted.map((file, i) => [file, pending[i].id]));
    onChange((current) => [...current, ...pending]);

    setBusy(true);
    try {
      const results = await processFiles(accepted);
      const byId = new Map(results.map((r) => [idFor.get(r.file), r]));
      onChange((current) =>
        current.map((item) => {
          const r = byId.get(item.id);
          if (!r) return item;
          return r.ok
            ? { ...item, status: 'done', result: r.result }
            : { ...item, status: 'error', error: r.error };
        })
      );
      results.forEach((r) => {
        if (!r.ok) toast.error(`${r.file.name}: ${r.error}`);
      });
    } finally {
      setBusy(false);
    }
  }

  function onInput(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = ''; // so the same photo can be picked again
    if (picked.length > 0) void addFiles(picked);
  }

  const off = disabled || busy || full;
  const buttonClass = cn(
    'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium press-scale',
    off && 'pointer-events-none opacity-50'
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {/* Labels wrapping the input: one tap opens the picker once. */}
        <label className={buttonClass}>
          <ImagePlus className="h-4 w-4" />
          Add photos or video
          <input
            type="file"
            accept="image/*,video/*,.heic,.heif"
            multiple
            onChange={onInput}
            disabled={off}
            className="sr-only"
          />
        </label>
        <label className={cn(buttonClass, 'sm:hidden')}>
          <Camera className="h-4 w-4" />
          Camera
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onInput}
            disabled={off}
            className="sr-only"
          />
        </label>
      </div>
      <p className="mt-1 text-xs text-muted">
        Up to {EDIT_MEDIA_LIMITS.photos} photos and 1 video (30 seconds, 25MB). Reviewers
        see them, and approved ones are added to the spot.
      </p>

      {items.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                'relative aspect-square overflow-hidden rounded-[10px] border bg-secondary',
                item.status === 'error' && 'border-destructive'
              )}
            >
              {item.result?.thumbnail ? (
                <Image
                  src={item.result.thumbnail}
                  alt={item.name || 'Selected file'}
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  {item.kind === 'video' ? (
                    <Video className="h-6 w-6 text-muted" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-muted" />
                  )}
                </div>
              )}

              {item.status === 'processing' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                </div>
              )}
              {item.status === 'error' && (
                <div
                  className="absolute inset-0 flex items-center justify-center bg-destructive/80"
                  title={item.error}
                >
                  <AlertCircle className="h-5 w-5 text-destructive-foreground" />
                </div>
              )}
              {item.status === 'done' && item.result && (
                <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[10px] text-white">
                  {item.kind === 'video' && item.result.duration
                    ? `${item.result.duration}s`
                    : formatBytes(item.result.compressedSize)}
                </span>
              )}

              <button
                type="button"
                onClick={() => onChange((current) => current.filter((i) => i.id !== item.id))}
                disabled={disabled || item.status === 'processing'}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"
                aria-label={`Remove ${item.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
