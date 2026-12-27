'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { updateMediaCrop, type ReviewMedia } from '@/lib/admin';
import { cropStyle } from '@/lib/media-crop';

/** Admin tool: pick the focal point and zoom that the 4:3 frame shows. */
export default function CropEditor({
  media,
  onClose,
  onSaved,
}: {
  media: ReviewMedia;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [crop, setCrop] = useState({
    focusX: media.focusX,
    focusY: media.focusY,
    zoom: media.zoom,
  });
  const [saving, setSaving] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  function pick(e: React.PointerEvent) {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setCrop((c) => ({ ...c, focusX: Math.round(x), focusY: Math.round(y) }));
  }

  async function save() {
    setSaving(true);
    try {
      await updateMediaCrop(media.spotId, media.id, crop);
      toast.success('Crop saved');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save crop');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-[16px] border bg-surface p-4">
        <p className="text-sm font-medium">Choose what shows</p>
        <p className="mt-1 text-xs text-muted">
          Tap or drag on the photo to set the centre, then zoom in if needed.
        </p>

        <div
          ref={frameRef}
          className="relative mt-3 aspect-[4/3] touch-none overflow-hidden rounded-[12px] border bg-secondary"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            pick(e);
          }}
          onPointerMove={(e) => dragging.current && pick(e)}
          onPointerUp={() => (dragging.current = false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={media.url}
            alt="Crop preview"
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-cover"
            style={cropStyle(crop)}
          />
        </div>

        <label className="mt-3 block text-xs text-muted">
          Zoom ({crop.zoom.toFixed(1)}x)
          <input
            type="range"
            min={1}
            max={4}
            step={0.1}
            value={crop.zoom}
            onChange={(e) => setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))}
            className="mt-1 w-full"
          />
        </label>

        <div className="mt-4 flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setCrop({ focusX: 50, focusY: 50, zoom: 1 })}
          >
            Reset
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={saving}>
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
