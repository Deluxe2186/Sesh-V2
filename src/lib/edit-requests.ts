'use client';

import { createClient } from '@/lib/supabase/client';
import { isInNigeria } from '@/lib/location';
import { refreshPublicSpotPages } from '@/lib/admin';

/** Column names a skater may propose a change to, with readable labels. */
export const EDITABLE_FIELDS = {
  name: 'Name',
  area: 'Area',
  obstacles: 'Obstacles',
  surface: 'Surface',
  shelter: 'Shelter',
  security_level: 'Security level',
  security_note: 'Security note',
  best_time: 'Best time',
  notes: 'Description',
  how_to_find: 'How to find it',
  lat: 'Latitude',
  lng: 'Longitude',
} as const;

export type EditableField = keyof typeof EDITABLE_FIELDS;

/** Only the fields that differ from what the spot says now. */
export type ProposedChanges = Partial<Record<EditableField, string | string[]>>;

const BUCKET = 'spot-media';

/** Limits for photos and videos on one suggestion. */
export const EDIT_MEDIA_LIMITS = { photos: 6, videos: 1 } as const;

/** A file the skater picked, already processed in the browser. */
export interface EditMediaUpload {
  name: string;
  kind: 'image' | 'video';
  blob: Blob;
  mimeType: string;
  duration?: number;
}

/** A stored file on a request, as the review queue sees it. */
export interface EditRequestMedia {
  kind: 'image' | 'video';
  path: string;
  sizeBytes: number;
  durationS?: number;
  url: string;
}

type StoredMedia = {
  kind: 'image' | 'video';
  path: string;
  size_bytes: number;
  duration_s?: number;
};

export interface EditRequest {
  id: string;
  spotId: string;
  spotName: string;
  note: string;
  changes: ProposedChanges;
  media: EditRequestMedia[];
  status: 'open' | 'approved' | 'rejected';
  createdAt: string;
  requestedBy: { name: string; handle: string } | null;
}

export async function submitEditRequest(
  spotId: string,
  changes: ProposedChanges,
  note: string,
  files: EditMediaUpload[] = [],
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to suggest an edit');
  if (Object.keys(changes).length === 0 && files.length === 0) {
    throw new Error('Nothing has been changed yet');
  }
  if (changes.lat !== undefined && changes.lng !== undefined) {
    if (!isInNigeria(Number(changes.lat), Number(changes.lng))) {
      throw new Error('That pin is outside Nigeria.');
    }
  }
  const photos = files.filter((f) => f.kind === 'image').length;
  const videos = files.filter((f) => f.kind === 'video').length;
  if (photos > EDIT_MEDIA_LIMITS.photos) {
    throw new Error(`Add up to ${EDIT_MEDIA_LIMITS.photos} photos`);
  }
  if (videos > EDIT_MEDIA_LIMITS.videos) {
    throw new Error('Only 1 video per suggestion');
  }

  // 1. Upload into the requester's own folder. The storage policy only lets a
  // user write under their uid, and the table checks the paths match.
  const batch = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const stored: StoredMedia[] = [];
  const cleanup = async () => {
    if (stored.length > 0) {
      await supabase.storage.from(BUCKET).remove(stored.map((m) => m.path));
    }
  };

  onProgress?.(0, files.length);
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.blob.size > 31457280) {
        throw new Error(`${file.name} is too large to upload`);
      }
      const ext =
        file.kind === 'image'
          ? 'jpg'
          : (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
      const path = `${user.id}/edits/${spotId.replace(/[^a-zA-Z0-9_-]/g, '_')}/${batch}/${i}.${ext}`;

      const { error } = await supabase.storage.from(BUCKET).upload(path, file.blob, {
        contentType: file.mimeType || (file.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
        upsert: false,
      });
      if (error) throw new Error(`Failed to upload ${file.name}: ${error.message}`);

      stored.push({
        kind: file.kind,
        path,
        size_bytes: file.blob.size,
        ...(file.duration !== undefined ? { duration_s: file.duration } : {}),
      });
      onProgress?.(i + 1, files.length);
    }

    // 2. Record the request. If this fails, the uploads are orphans: remove them.
    const { error } = await supabase.from('spot_edit_requests').insert({
      spot_id: spotId,
      requester_id: user.id,
      changes,
      media: stored,
      note: note.trim() || null,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    await cleanup().catch(() => {});
    throw error;
  }
}

type RequestRow = {
  id: string;
  spot_id: string;
  changes: ProposedChanges;
  media: StoredMedia[] | null;
  note: string | null;
  status: EditRequest['status'];
  created_at: string;
  spots: { name: string | null } | { name: string | null }[] | null;
  profiles:
    | { name: string | null; handle: string | null }
    | { name: string | null; handle: string | null }[]
    | null;
};

function first<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

/** Every suggestion, for the review queue. */
export async function getEditRequests(
  status?: EditRequest['status']
): Promise<EditRequest[]> {
  const supabase = createClient();
  let query = supabase
    .from('spot_edit_requests')
    .select(
      'id, spot_id, changes, media, note, status, created_at, spots:spot_id (name), profiles:requester_id (name, handle)'
    )
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as RequestRow[]).map((row) => {
    const spot = first(row.spots);
    const who = first(row.profiles);
    return {
      id: row.id,
      spotId: row.spot_id,
      spotName: spot?.name ?? row.spot_id,
      note: row.note ?? '',
      changes: row.changes ?? {},
      media: (row.media ?? []).map((m) => ({
        kind: m.kind,
        path: m.path,
        sizeBytes: m.size_bytes,
        durationS: m.duration_s,
        url: supabase.storage.from(BUCKET).getPublicUrl(m.path).data.publicUrl,
      })),
      status: row.status,
      createdAt: row.created_at,
      requestedBy: who?.handle
        ? { name: who.name ?? '', handle: who.handle }
        : null,
    };
  });
}

/** Applies the change to the spot and marks the request approved, in one go. */
export async function approveEditRequest(requestId: string): Promise<void> {
  const supabase = createClient();
  const { data: request } = await supabase
    .from('spot_edit_requests')
    .select('spot_id')
    .eq('id', requestId)
    .maybeSingle();
  const { error } = await supabase.rpc('apply_spot_edit_request', {
    p_request_id: requestId,
  });
  if (error) throw new Error(error.message);
  await refreshPublicSpotPages(request?.spot_id ?? undefined);
}

export async function rejectEditRequest(
  requestId: string,
  media: EditRequestMedia[] = []
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase
    .from('spot_edit_requests')
    .update({
      status: 'rejected',
      reviewed_by: user?.id ?? null,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', requestId);
  if (error) throw new Error(error.message);

  // Rejected photos are not needed. Reviewers may delete any spot-media file
  // (0008); if this fails the rejection still stands.
  if (media.length > 0) {
    await supabase.storage
      .from(BUCKET)
      .remove(media.map((m) => m.path))
      .catch(() => {});
  }
}
