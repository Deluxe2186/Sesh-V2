'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { submitEditRequest, type ProposedChanges } from '@/lib/edit-requests';
import type { Spot } from '@/types';
import { cn } from '@/lib/utils';
import SpotMapPicker from '@/components/SpotMapPicker';
import EditMediaPicker, { type EditMediaItem } from '@/components/spot/EditMediaPicker';

const OBSTACLES = [
  'Stairs',
  'Ramp',
  'Rail',
  'Ledge',
  'Gap',
  'Flatground',
  'Bank',
  'Manual pad',
  'Bowl',
];
const SURFACES = ['Smooth', 'Average', 'Rough'];
const SHELTERS = ['Open', 'Partly covered', 'Covered'];
const SECURITY = ['Low', 'Medium', 'High'];

const inputClass =
  'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent';

function sameList(a: string[], b: string[]) {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/**
 * Lets any signed-in skater propose corrections. Nothing changes on the spot
 * until a reviewer approves it, so this is safe to leave open to everyone.
 */
export default function SuggestEditDialog({
  spot,
  open,
  onOpenChange,
}: {
  spot: Spot;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(spot.name);
  const [area, setArea] = useState(spot.area);
  const [obstacles, setObstacles] = useState<string[]>(spot.obstacles);
  const [surface, setSurface] = useState<string>(spot.surface);
  const [shelter, setShelter] = useState<string>(spot.shelter);
  const [security, setSecurity] = useState<string>(spot.securityLevel);
  const [securityNote, setSecurityNote] = useState(spot.securityNote);
  const [bestTime, setBestTime] = useState(spot.bestTime);
  const [notes, setNotes] = useState(spot.notes);
  const [lat, setLat] = useState(spot.lat);
  const [lng, setLng] = useState(spot.lng);
  const [why, setWhy] = useState('');
  const [media, setMedia] = useState<EditMediaItem[]>([]);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // Only what the skater actually changed travels to the reviewer.
  const changes: ProposedChanges = {};
  if (name.trim() !== spot.name) changes.name = name.trim();
  if (area.trim() !== spot.area) changes.area = area.trim();
  if (!sameList(obstacles, spot.obstacles)) changes.obstacles = obstacles;
  if (surface !== spot.surface) changes.surface = surface;
  if (shelter !== spot.shelter) changes.shelter = shelter;
  if (security !== spot.securityLevel) changes.security_level = security;
  if (securityNote.trim() !== spot.securityNote) changes.security_note = securityNote.trim();
  if (bestTime.trim() !== spot.bestTime) changes.best_time = bestTime.trim();
  if (notes.trim() !== spot.notes) changes.notes = notes.trim();
  const movedMetres =
    Math.hypot(lat - spot.lat, (lng - spot.lng) * Math.cos((spot.lat * Math.PI) / 180)) *
    111_320;
  if (movedMetres > 5) {
    changes.lat = String(lat);
    changes.lng = String(lng);
  }

  const changeCount = Object.keys(changes).length;
  const readyMedia = media.filter((m) => m.status === 'done' && m.result);
  const mediaBusy = media.some((m) => m.status === 'processing');
  const mediaErrors = media.some((m) => m.status === 'error');
  const canSend = (changeCount > 0 || readyMedia.length > 0) && !mediaBusy && !mediaErrors;

  const summary = [
    changeCount > 0 ? `${changeCount} change${changeCount === 1 ? '' : 's'}` : '',
    readyMedia.length > 0 ? `${readyMedia.length} file${readyMedia.length === 1 ? '' : 's'}` : '',
  ]
    .filter(Boolean)
    .join(' + ');

  function toggleObstacle(obstacle: string) {
    setObstacles((current) =>
      current.includes(obstacle)
        ? current.filter((o) => o !== obstacle)
        : [...current, obstacle]
    );
  }

  async function handleSubmit() {
    setSending(true);
    try {
      await submitEditRequest(
        spot.id,
        changes,
        why,
        readyMedia.map((m) => ({
          name: m.name,
          kind: m.kind,
          blob: m.result!.blob,
          mimeType: m.result!.mimeType,
          duration: m.result!.duration,
        })),
        (done, total) => setProgress(total > 0 ? { done, total } : null)
      );
      toast.success('Suggestion sent. A reviewer will take a look.');
      onOpenChange(false);
      setWhy('');
      setMedia([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not send that');
    } finally {
      setSending(false);
      setProgress(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Suggest an edit</DialogTitle>
          <DialogDescription>
            Change what is wrong and send it. Nothing on the spot changes until a
            reviewer approves it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">Name</span>
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Area</span>
              <input className={inputClass} value={area} onChange={(e) => setArea(e.target.value)} />
            </label>
          </div>

          <div>
            <span className="text-sm font-medium">Obstacles</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {OBSTACLES.map((obstacle) => {
                const on = obstacles.includes(obstacle);
                return (
                  <button
                    key={obstacle}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleObstacle(obstacle)}
                    className={cn(
                      'min-h-[40px] rounded-full border px-3.5 text-sm font-medium press-scale',
                      on
                        ? 'border-accent bg-accent text-accent-foreground'
                        : 'border-border bg-background'
                    )}
                  >
                    {obstacle}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-sm font-medium">Surface</span>
              <select className={inputClass} value={surface} onChange={(e) => setSurface(e.target.value)}>
                {SURFACES.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">Shelter</span>
              <select className={inputClass} value={shelter} onChange={(e) => setShelter(e.target.value)}>
                {SHELTERS.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium">Security</span>
              <select className={inputClass} value={security} onChange={(e) => setSecurity(e.target.value)}>
                {SECURITY.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium">Security note</span>
            <input
              className={inputClass}
              value={securityNote}
              onChange={(e) => setSecurityNote(e.target.value)}
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Best time</span>
            <input className={inputClass} value={bestTime} onChange={(e) => setBestTime(e.target.value)} />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Description</span>
            <Textarea
              className="mt-1"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div>
            <span className="text-sm font-medium">Location</span>
            <p className="mb-2 text-xs text-muted">
              Tap the map if the pin is in the wrong place.
            </p>
            <SpotMapPicker
              lat={lat}
              lng={lng}
              onChange={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
              approximate={false}
              onApproximateChange={() => {}}
              showApproximate={false}
              height="220px"
              disabled={sending}
            />
            {movedMetres > 5 && (
              <p className="mt-1 text-xs text-muted">
                Moved about {Math.round(movedMetres)}m.{' '}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setLat(spot.lat);
                    setLng(spot.lng);
                  }}
                >
                  Put it back
                </button>
              </p>
            )}
          </div>

          <div>
            <span className="text-sm font-medium">
              Photos &amp; video <span className="font-normal text-muted">Optional</span>
            </span>
            <p className="mb-2 text-xs text-muted">
              Show what changed: a new obstacle, a capped rail, a fresh surface.
            </p>
            <EditMediaPicker items={media} onChange={setMedia} disabled={sending} />
            {mediaErrors && (
              <p className="mt-2 text-xs text-destructive">
                Remove the files marked in red to send.
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="suggest-why" className="text-sm font-medium">
              Why? <span className="font-normal text-muted">Optional</span>
            </Label>
            <Textarea
              id="suggest-why"
              className="mt-1"
              rows={2}
              maxLength={300}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="They capped the ledges last month."
            />
          </div>
        </div>

        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <span className="mr-auto self-center text-xs text-muted">
            {summary || 'No changes yet'}
          </span>
          <Button
            variant="ghost"
            className="min-h-[44px] rounded-full press-scale"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button
            className="min-h-[44px] rounded-full press-scale"
            onClick={handleSubmit}
            disabled={!canSend || sending}
          >
            {sending
              ? progress && progress.done < progress.total
                ? `Uploading ${progress.done + 1}/${progress.total}…`
                : 'Sending…'
              : 'Send suggestion'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
