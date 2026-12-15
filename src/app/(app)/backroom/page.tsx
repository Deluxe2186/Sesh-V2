'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Crop, ImagePlus, MapPin, Pencil, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import SeshLoader from '@/components/SeshLoader';
import {
  addSpotMedia,
  getSubmissions,
  isAdmin as checkAdmin,
  removeSpotMedia,
  reorderSpotMedia,
  setSpotStatus,
  updateSpotDetails,
  type ReviewMedia,
  type ReviewSpot,
  type SpotEdits,
} from '@/lib/admin';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import CropEditor from '@/components/spot/CropEditor';
import { cropStyle } from '@/lib/media-crop';
import SpotMapPicker from '@/components/SpotMapPicker';
import {
  approveEditRequest,
  getEditRequests,
  rejectEditRequest,
  EDITABLE_FIELDS,
  type EditableField,
  type EditRequest,
} from '@/lib/edit-requests';

type Filter = ReviewSpot['status'] | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'pending_review', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

const STATUS_LABEL: Record<ReviewSpot['status'], string> = {
  pending_review: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

const OBSTACLE_CHOICES = [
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
const SECURITY_LEVELS = ['Low', 'Medium', 'High'];

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  'mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent';

function EditSpotForm({
  spot,
  onCancel,
  onSaved,
}: {
  spot: ReviewSpot;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [edits, setEdits] = useState<SpotEdits>({
    name: spot.name,
    area: spot.area,
    obstacles: spot.obstacles,
    surface: spot.surface || 'Average',
    shelter: spot.shelter || 'Open',
    securityLevel: spot.securityLevel || 'Low',
    securityNote: spot.securityNote,
    bestTime: spot.bestTime,
    notes: spot.notes,
    howToFind: spot.howToFind,
    lat: spot.lat,
    lng: spot.lng,
    approximateLocation: spot.approximateLocation,
  });
  const [saving, setSaving] = useState(false);

  function set<K extends keyof SpotEdits>(key: K, value: SpotEdits[K]) {
    setEdits((current) => ({ ...current, [key]: value }));
  }

  function toggleObstacle(obstacle: string) {
    set(
      'obstacles',
      edits.obstacles.includes(obstacle)
        ? edits.obstacles.filter((o) => o !== obstacle)
        : [...edits.obstacles, obstacle]
    );
  }

  async function handleSave() {
    if (!edits.name.trim()) {
      toast.error('A spot needs a name');
      return;
    }
    setSaving(true);
    try {
      await updateSpotDetails(spot.id, edits);
      toast.success('Spot updated');
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save that');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 space-y-4 rounded-[12px] border bg-secondary p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <input
            className={inputClass}
            value={edits.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </Field>
        <Field label="Area">
          <input
            className={inputClass}
            value={edits.area}
            onChange={(e) => set('area', e.target.value)}
          />
        </Field>
      </div>

      <div>
        <span className="text-sm font-medium">Obstacles</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {OBSTACLE_CHOICES.map((obstacle) => {
            const on = edits.obstacles.includes(obstacle);
            return (
              <button
                key={obstacle}
                type="button"
                aria-pressed={on}
                onClick={() => toggleObstacle(obstacle)}
                className={cn(
                  'min-h-[40px] rounded-full border px-3.5 text-sm font-medium transition-all duration-fast press-scale',
                  on
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-background hover:border-accent/40'
                )}
              >
                {obstacle}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Surface">
          <select
            className={inputClass}
            value={edits.surface}
            onChange={(e) => set('surface', e.target.value)}
          >
            {SURFACES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Shelter">
          <select
            className={inputClass}
            value={edits.shelter}
            onChange={(e) => set('shelter', e.target.value)}
          >
            {SHELTERS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Security">
          <select
            className={inputClass}
            value={edits.securityLevel}
            onChange={(e) => set('securityLevel', e.target.value)}
          >
            {SECURITY_LEVELS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Best time">
        <input
          className={inputClass}
          value={edits.bestTime}
          onChange={(e) => set('bestTime', e.target.value)}
        />
      </Field>

      <Field label="Security note">
        <input
          className={inputClass}
          value={edits.securityNote}
          onChange={(e) => set('securityNote', e.target.value)}
        />
      </Field>

      <Field label="Description">
        <textarea
          className={inputClass}
          rows={3}
          value={edits.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
      </Field>

      <Field label="How to find it">
        <textarea
          className={inputClass}
          rows={2}
          value={edits.howToFind}
          onChange={(e) => set('howToFind', e.target.value)}
        />
      </Field>

      <div>
        <span className="text-sm font-medium">Location</span>
        <p className="mb-2 text-xs text-muted">
          Drag the pin to correct where the spot actually is.
        </p>
        <SpotMapPicker
          lat={edits.lat}
          lng={edits.lng}
          onChange={(lat, lng) => setEdits((c) => ({ ...c, lat, lng }))}
          approximate={edits.approximateLocation}
          onApproximateChange={(value) =>
            set('approximateLocation', value)
          }
          height="260px"
          disabled={saving}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          className="min-h-[44px] rounded-full press-scale"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
        <Button
          variant="ghost"
          className="min-h-[44px] rounded-full press-scale"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

function MediaStrip({
  spot,
  onChanged,
}: {
  spot: ReviewSpot;
  onChanged: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [cropping, setCropping] = useState<ReviewMedia | null>(null);
  // Shown order, so a move shows at once; reset whenever the spot reloads.
  const [order, setOrder] = useState<ReviewMedia[]>(spot.media);
  useEffect(() => setOrder(spot.media), [spot.media]);
  const thumbnailId = order.find((m) => m.kind === 'image')?.id;

  async function handleMove(index: number, step: -1 | 1) {
    const target = index + step;
    if (target < 0 || target >= order.length) return;
    const previous = order;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    setBusy(true);
    try {
      await reorderSpotMedia(
        spot.id,
        next.map((m) => m.id)
      );
    } catch (error) {
      setOrder(previous);
      toast.error(error instanceof Error ? error.message : 'Could not save the order');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(media: ReviewMedia) {
    setBusy(true);
    try {
      await removeSpotMedia(media);
      toast.success('Photo removed');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not remove it');
    } finally {
      setBusy(false);
      setConfirmRemoveId(null);
    }
  }

  async function handleAdd(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        await addSpotMedia(spot.id, file);
      }
      toast.success(files.length > 1 ? 'Photos added' : 'Photo added');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          Photos and video
          <span className="ml-2 text-xs font-normal text-muted">
            {spot.media.length} file{spot.media.length === 1 ? '' : 's'}
          </span>
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-[40px] rounded-full press-scale"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <ImagePlus className="mr-2 h-4 w-4" />
          Add
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => handleAdd(e.target.files)}
        />
      </div>

      {order.length > 1 && (
        <p className="mt-1 text-xs text-muted">
          Use the arrows to set the order. The first file is the cover on the spot page; the
          first photo is the thumbnail in lists and link previews.
        </p>
      )}

      {order.length === 0 ? (
        <p className="mt-3 rounded-[12px] border border-dashed p-4 text-sm text-muted">
          No files on this spot yet.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-3">
          {order.map((media, index) => (
            <li key={media.id} className="flex w-24 flex-col gap-1">
              <div className="relative">
                <div className="h-24 w-24 overflow-hidden rounded-[12px] border bg-secondary">
                  {media.kind === 'video' ? (
                    <video
                      src={media.url}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={media.url}
                      alt={`${spot.name} submission`}
                      className="h-full w-full object-cover"
                      style={cropStyle(media)}
                      loading="lazy"
                    />
                  )}
                </div>
                {media.kind === 'image' && (
                  <button
                    type="button"
                    onClick={() => setCropping(media)}
                    disabled={busy}
                    aria-label="Crop this photo"
                    className="absolute -left-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border bg-surface text-muted shadow-sm transition-colors hover:text-foreground"
                  >
                    <Crop className="h-4 w-4" />
                  </button>
                )}
                {confirmRemoveId === media.id ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[12px] bg-background/95 p-1 text-center">
                    <span className="text-[11px] font-medium leading-tight">Remove?</span>
                    <button
                      type="button"
                      onClick={() => handleRemove(media)}
                      disabled={busy}
                      className="rounded-full bg-destructive px-2 py-1 text-[11px] font-semibold text-destructive-foreground"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(null)}
                      disabled={busy}
                      className="text-[11px] text-muted underline"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveId(media.id)}
                    disabled={busy}
                    aria-label="Remove this file"
                    className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border bg-surface text-muted shadow-sm transition-colors hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                {media.kind === 'video' && (
                  <span className="absolute bottom-1 left-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    Video
                  </span>
                )}
              </div>
              <span className="h-3 text-center text-[10px] font-medium leading-3 text-accent">
                {[index === 0 && 'Cover', media.id === thumbnailId && 'Thumbnail']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleMove(index, -1)}
                  disabled={busy || index === 0}
                  aria-label="Move earlier"
                  className="flex h-8 w-8 items-center justify-center rounded-full border bg-surface text-muted transition-colors hover:text-foreground disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(index, 1)}
                  disabled={busy || index === order.length - 1}
                  aria-label="Move later"
                  className="flex h-8 w-8 items-center justify-center rounded-full border bg-surface text-muted transition-colors hover:text-foreground disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {cropping && (
        <CropEditor
          media={cropping}
          onClose={() => setCropping(null)}
          onSaved={onChanged}
        />
      )}
    </div>
  );
}

function SubmissionCard({
  spot,
  onChanged,
}: {
  spot: ReviewSpot;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);

  async function decide(status: ReviewSpot['status']) {
    setBusy(true);
    try {
      await setSpotStatus(spot.id, status);
      toast.success(status === 'approved' ? 'Spot approved' : 'Spot rejected');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save that');
    } finally {
      setBusy(false);
      setConfirmReject(false);
    }
  }

  const submitted = new Date(spot.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <article className="rounded-[16px] border bg-surface p-5 animate-fade-in-up">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold font-display">{spot.name}</h2>
          <p className="text-sm text-muted">
            {spot.area} · submitted {submitted}
            {spot.submittedBy ? ` by @${spot.submittedBy.handle}` : ''}
          </p>
        </div>
        <Badge
          variant={
            spot.status === 'approved'
              ? 'success'
              : spot.status === 'rejected'
                ? 'destructive'
                : 'warning'
          }
        >
          {STATUS_LABEL[spot.status]}
        </Badge>
      </header>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Obstacles</dt>
          <dd className="min-w-0">{spot.obstacles.join(', ') || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Surface</dt>
          <dd>{spot.surface || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Shelter</dt>
          <dd>{spot.shelter || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Best time</dt>
          <dd className="min-w-0">{spot.bestTime || '—'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Security</dt>
          <dd className="min-w-0">
            {spot.securityLevel || '—'}
            {spot.securityNote ? ` — ${spot.securityNote}` : ''}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">Pin</dt>
          <dd className="min-w-0">
            {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
            {spot.approximateLocation ? ' (approximate)' : ''}
          </dd>
        </div>
      </dl>

      {spot.notes && (
        <div className="mt-4">
          <p className="text-sm font-medium">Description</p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted">{spot.notes}</p>
        </div>
      )}

      {spot.howToFind && (
        <div className="mt-3">
          <p className="text-sm font-medium">How to find it</p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted">{spot.howToFind}</p>
        </div>
      )}

      {editing ? (
        <EditSpotForm
          spot={spot}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onChanged();
          }}
        />
      ) : null}

      <MediaStrip spot={spot} onChanged={onChanged} />

      <footer className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
        <Button
          variant="outline"
          className="min-h-[44px] rounded-full press-scale"
          onClick={() => setEditing((v) => !v)}
          disabled={busy}
        >
          <Pencil className="mr-2 h-4 w-4" />
          {editing ? 'Close editor' : 'Edit details'}
        </Button>
        {spot.status !== 'approved' && (
          <Button
            type="button"
            className="min-h-[44px] rounded-full press-scale"
            onClick={() => decide('approved')}
            disabled={busy}
          >
            <Check className="mr-2 h-4 w-4" />
            Approve
          </Button>
        )}
        {spot.status !== 'rejected' &&
          (confirmReject ? (
            <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-destructive/40 bg-destructive/5 px-3 py-1.5">
              <span className="text-sm">
                Take {spot.status === 'approved' ? 'this off the map' : 'this out of the queue'}?
              </span>
              <Button
                type="button"
                variant="destructive"
                className="min-h-[40px] rounded-full press-scale"
                onClick={() => decide('rejected')}
                disabled={busy}
              >
                {busy ? 'Rejecting…' : 'Yes, reject'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-[40px] rounded-full press-scale"
                onClick={() => setConfirmReject(false)}
                disabled={busy}
              >
                Keep it
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] rounded-full press-scale"
              onClick={() => setConfirmReject(true)}
              disabled={busy}
            >
              <X className="mr-2 h-4 w-4" />
              Reject
            </Button>
          ))}
        {spot.status === 'approved' && (
          <Link href={`/spot/${spot.id}`} className="ml-auto">
            <Button variant="ghost" className="min-h-[44px] rounded-full press-scale">
              View on Sesh
            </Button>
          </Link>
        )}
      </footer>
    </article>
  );
}

function EditRequestCard({
  request,
  onChanged,
}: {
  request: EditRequest;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);

  async function resolve(approve: boolean) {
    setBusy(true);
    try {
      if (approve) {
        await approveEditRequest(request.id);
        toast.success('Edit applied to the spot');
      } else {
        await rejectEditRequest(request.id, request.media);
        toast.success('Suggestion rejected');
      }
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save that');
    } finally {
      setBusy(false);
      setConfirmReject(false);
    }
  }

  const when = new Date(request.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <article className="rounded-[16px] border bg-surface p-5 animate-fade-in-up">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold font-display">{request.spotName}</h3>
          <p className="text-sm text-muted">
            suggested {when}
            {request.requestedBy ? ` by @${request.requestedBy.handle}` : ''}
          </p>
        </div>
        <Badge
          variant={
            request.status === 'approved'
              ? 'success'
              : request.status === 'rejected'
                ? 'destructive'
                : 'warning'
          }
        >
          {request.status === 'open' ? 'Open' : request.status === 'approved' ? 'Applied' : 'Rejected'}
        </Badge>
      </header>

      {request.note && (
        <p className="mt-3 rounded-[12px] border bg-secondary p-3 text-sm">
          &ldquo;{request.note}&rdquo;
        </p>
      )}

      <ul className="mt-4 space-y-2">
        {/* A moved pin is one correction, not two numbers. */}
        {request.changes.lat !== undefined && request.changes.lng !== undefined && (
          <li className="text-sm">
            <span className="text-muted">Location: </span>
            <span className="font-medium">
              {Number(request.changes.lat).toFixed(5)},{' '}
              {Number(request.changes.lng).toFixed(5)}
            </span>
          </li>
        )}
        {(Object.keys(request.changes) as EditableField[])
          .filter((field) => field !== 'lat' && field !== 'lng')
          .map((field) => {
            const value = request.changes[field];
            return (
              <li key={field} className="text-sm">
                <span className="text-muted">{EDITABLE_FIELDS[field] ?? field}: </span>
                <span className="font-medium">
                  {Array.isArray(value) ? value.join(', ') || 'none' : String(value) || 'empty'}
                </span>
              </li>
            );
          })}
      </ul>

      {request.media.length > 0 && (
        <div className="mt-4">
          <p className="text-sm text-muted">
            {request.media.length} file{request.media.length === 1 ? '' : 's'}
            {request.status === 'open' ? ', added to the spot if you apply this' : ''}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {request.media.map((m) =>
              m.kind === 'video' ? (
                <video
                  key={m.path}
                  src={m.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-square w-full rounded-[10px] border bg-black object-cover"
                />
              ) : (
                <a
                  key={m.path}
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block aspect-square overflow-hidden rounded-[10px] border bg-secondary"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.url}
                    alt={`Photo for ${request.spotName}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </a>
              )
            )}
          </div>
        </div>
      )}

      {request.status === 'open' && (
        <footer className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
          <Button
            className="min-h-[44px] rounded-full press-scale"
            onClick={() => resolve(true)}
            disabled={busy}
          >
            <Check className="mr-2 h-4 w-4" />
            {busy ? 'Applying…' : 'Apply edit'}
          </Button>
          {confirmReject ? (
            <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-destructive/40 bg-destructive/5 px-3 py-1.5">
              <span className="text-sm">Discard this suggestion?</span>
              <Button
                variant="destructive"
                className="min-h-[40px] rounded-full press-scale"
                onClick={() => resolve(false)}
                disabled={busy}
              >
                Yes, reject
              </Button>
              <Button
                variant="ghost"
                className="min-h-[40px] rounded-full press-scale"
                onClick={() => setConfirmReject(false)}
                disabled={busy}
              >
                Keep
              </Button>
            </span>
          ) : (
            <Button
              variant="outline"
              className="min-h-[44px] rounded-full press-scale"
              onClick={() => setConfirmReject(true)}
              disabled={busy}
            >
              <X className="mr-2 h-4 w-4" />
              Reject
            </Button>
          )}
          <Link href={`/spot/${request.spotId}`} className="ml-auto">
            <Button variant="ghost" className="min-h-[44px] rounded-full press-scale">
              View spot
            </Button>
          </Link>
        </footer>
      )}
    </article>
  );
}

export default function BackroomPage() {
  const { user, ready } = useAuth();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [spots, setSpots] = useState<ReviewSpot[]>([]);
  const [filter, setFilter] = useState<Filter>('pending_review');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'spots' | 'edits'>('spots');
  const [editRequests, setEditRequests] = useState<EditRequest[]>([]);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setAllowed(false);
      return;
    }
    let cancelled = false;
    checkAdmin().then((result) => {
      if (!cancelled) setAllowed(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [submissions, requests] = await Promise.all([
        getSubmissions(filter === 'all' ? undefined : filter),
        getEditRequests(),
      ]);
      setSpots(submissions);
      setEditRequests(requests);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load submissions');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  const openEdits = editRequests.filter((r) => r.status === 'open').length;

  if (!ready || allowed === null) {
    return <SeshLoader />;
  }

  // The layout already turned non-admins away on the server. If the browser
  // disagrees (signed out in another tab), show the same not-found page.
  if (!allowed) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold font-display">Review queue</h1>
        <p className="mt-1 text-sm text-muted">
          Every spot anyone has submitted, and every correction skaters have
          suggested. Approving puts it on the map.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Section">
        {([
          { value: 'spots' as const, label: 'Submissions' },
          {
            value: 'edits' as const,
            label: openEdits > 0 ? `Edit requests (${openEdits})` : 'Edit requests',
          },
        ]).map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setTab(option.value)}
            aria-pressed={tab === option.value}
            className={cn(
              'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-all duration-fast press-scale',
              tab === option.value
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-surface hover:border-accent/40'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {tab === 'edits' ? (
        loading ? (
          <p className="text-sm text-muted">Loading suggestions…</p>
        ) : editRequests.length === 0 ? (
          <div className="rounded-[16px] border border-dashed p-10 text-center">
            <p className="text-sm font-medium">No suggestions yet</p>
            <p className="mt-1 text-sm text-muted">
              Skaters can suggest corrections from any spot page.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {editRequests.map((request) => (
              <EditRequestCard key={request.id} request={request} onChanged={load} />
            ))}
          </div>
        )
      ) : (
        <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter submissions">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            aria-pressed={filter === option.value}
            className={cn(
              'min-h-[40px] rounded-full border px-4 text-sm font-medium transition-all duration-fast press-scale',
              filter === option.value
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-surface hover:border-accent/40'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading submissions…</p>
      ) : spots.length === 0 ? (
        <div className="rounded-[16px] border border-dashed p-10 text-center">
          <MapPin className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="text-sm font-medium">Nothing to review</p>
          <p className="mt-1 text-sm text-muted">
            {filter === 'pending_review'
              ? 'No submissions are waiting.'
              : 'No spots with that status.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {spots.map((spot) => (
            <SubmissionCard key={spot.id} spot={spot} onChanged={load} />
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
}
