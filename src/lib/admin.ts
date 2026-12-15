'use client';

import { createClient } from '@/lib/supabase/client';
import { isInNigeria } from '@/lib/location';

const BUCKET = 'spot-media';

export interface ReviewMedia {
  id: string;
  spotId: string;
  kind: 'image' | 'video';
  path: string;
  url: string;
  sizeBytes: number;
  focusX: number;
  focusY: number;
  zoom: number;
}

export interface ReviewSpot {
  id: string;
  name: string;
  area: string;
  status: 'pending_review' | 'approved' | 'rejected';
  lat: number;
  lng: number;
  obstacles: string[];
  surface: string;
  shelter: string;
  securityLevel: string;
  securityNote: string;
  bestTime: string;
  notes: string;
  howToFind: string;
  approximateLocation: boolean;
  createdAt: string;
  submittedBy: { name: string; handle: string } | null;
  media: ReviewMedia[];
}

function publicUrl(path: string): string {
  return createClient().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Whether the signed-in user may use the review queue. */
export async function isAdmin(): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data, error } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .maybeSingle();

  if (error) return false;
  return Boolean(data?.is_admin);
}

type SpotRow = {
  id: string;
  name: string;
  area: string;
  status: ReviewSpot['status'];
  lat: number;
  lng: number;
  obstacles: string[] | null;
  surface: string | null;
  shelter: string | null;
  security_level: string | null;
  security_note: string | null;
  best_time: string | null;
  notes: string | null;
  how_to_find: string | null;
  approximate_location: boolean | null;
  created_at: string;
  profiles: { name: string | null; handle: string | null } | { name: string | null; handle: string | null }[] | null;
  spot_media:
    | {
        id: string;
        kind: 'image' | 'video';
        path: string;
        size_bytes: number;
        focus_x: number | null;
        focus_y: number | null;
        zoom: number | null;
        position: number | null;
        created_at: string;
      }[]
    | null;
};

/**
 * The order the public pages use: admin-set position first, then files with
 * none (new uploads) oldest first.
 */
function sortMedia<T extends { position: number | null; created_at: string }>(media: T[]): T[] {
  return [...media].sort((a, b) => {
    if (a.position !== b.position) {
      if (a.position === null) return 1;
      if (b.position === null) return -1;
      return a.position - b.position;
    }
    return a.created_at.localeCompare(b.created_at);
  });
}

function mapSpot(row: SpotRow): ReviewSpot {
  const submitter = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  return {
    id: row.id,
    name: row.name,
    area: row.area,
    status: row.status,
    lat: row.lat,
    lng: row.lng,
    obstacles: row.obstacles ?? [],
    surface: row.surface ?? '',
    shelter: row.shelter ?? '',
    securityLevel: row.security_level ?? '',
    securityNote: row.security_note ?? '',
    bestTime: row.best_time ?? '',
    notes: row.notes ?? '',
    howToFind: row.how_to_find ?? '',
    approximateLocation: Boolean(row.approximate_location),
    createdAt: row.created_at,
    submittedBy: submitter?.handle
      ? { name: submitter.name ?? '', handle: submitter.handle }
      : null,
    media: sortMedia(row.spot_media ?? []).map((m) => ({
      id: m.id,
      spotId: row.id,
      kind: m.kind,
      path: m.path,
      url: publicUrl(m.path),
      sizeBytes: m.size_bytes,
      focusX: Number(m.focus_x ?? 50),
      focusY: Number(m.focus_y ?? 50),
      zoom: Number(m.zoom ?? 1),
    })),
  };
}

const SELECT = `
  id, name, area, status, lat, lng, obstacles, surface, shelter,
  security_level, security_note, best_time, notes, how_to_find,
  approximate_location, created_at,
  profiles:created_by (name, handle),
  spot_media (id, kind, path, size_bytes, focus_x, focus_y, zoom, position, created_at)
`;

/** Every submission, oldest pending first so the queue reads top to bottom. */
export async function getSubmissions(
  status?: ReviewSpot['status']
): Promise<ReviewSpot[]> {
  const supabase = createClient();
  let query = supabase.from('spots').select(SELECT).order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as SpotRow[]).map(mapSpot);
}

export async function setSpotStatus(
  spotId: string,
  status: ReviewSpot['status']
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('spots')
    .update({ status, verified: status === 'approved' })
    .eq('id', spotId);
  if (error) throw new Error(error.message);
  await refreshPublicSpotPages(spotId);
}

/**
 * Explore, heatmap and spot pages are cached, so ask the server to rebuild
 * them after a review change. Without this an approved spot stayed missing
 * and a rejected one stayed listed for visitors. Never fails the change itself.
 */
export async function refreshPublicSpotPages(spotId?: string): Promise<void> {
  try {
    await fetch('/api/revalidate-spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(spotId ? { spotId } : {}),
    });
  } catch {
    // The pages still refresh on their own schedule.
  }
}

/** Removes the storage file first, then the row that points at it. */
export async function removeSpotMedia(media: ReviewMedia): Promise<void> {
  const supabase = createClient();

  const { error: fileError } = await supabase.storage.from(BUCKET).remove([media.path]);
  if (fileError) throw new Error(fileError.message);

  const { error } = await supabase.from('spot_media').delete().eq('id', media.id);
  if (error) throw new Error(error.message);
  await refreshPublicSpotPages(media.spotId);
}

/**
 * Adds a photo or video to a spot. The file goes under the admin's own uid
 * folder, which the bucket's insert policy already permits.
 */
export async function addSpotMedia(spotId: string, file: File): Promise<ReviewMedia> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Must be signed in');

  const kind: ReviewMedia['kind'] = file.type.startsWith('video/') ? 'video' : 'image';
  const extension = file.name.includes('.') ? file.name.split('.').pop() : undefined;
  const safeExtension = extension?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `${user.id}/${spotId}-${Date.now()}.${safeExtension}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw new Error(uploadError.message);

  const { data, error } = await supabase
    .from('spot_media')
    .insert({ spot_id: spotId, kind, path, size_bytes: file.size })
    .select('id, kind, path, size_bytes')
    .single();

  if (error) {
    // Don't leave an orphan file behind if the row fails.
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(error.message);
  }

  await refreshPublicSpotPages(spotId);
  return {
    id: data.id,
    spotId,
    kind: data.kind as ReviewMedia['kind'],
    path: data.path,
    url: publicUrl(data.path),
    sizeBytes: data.size_bytes,
    focusX: 50,
    focusY: 50,
    zoom: 1,
  };
}

/** Saves which part of a photo is shown. */
export async function updateMediaCrop(
  spotId: string,
  mediaId: string,
  crop: { focusX: number; focusY: number; zoom: number }
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('spot_media')
    .update({ focus_x: crop.focusX, focus_y: crop.focusY, zoom: crop.zoom })
    .eq('id', mediaId);
  if (error) throw new Error(error.message);
  await refreshPublicSpotPages(spotId);
}

/**
 * Saves the order of a spot's files: the first is the cover on the spot
 * page, the first photo is the list thumbnail and share image.
 */
export async function reorderSpotMedia(spotId: string, orderedIds: string[]): Promise<void> {
  const supabase = createClient();
  const results = await Promise.all(
    orderedIds.map((id, position) =>
      supabase.from('spot_media').update({ position }).eq('id', id).eq('spot_id', spotId)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  await refreshPublicSpotPages(spotId);
}

/** The fields a reviewer may correct on a submitted spot. */
export interface SpotEdits {
  name: string;
  area: string;
  obstacles: string[];
  surface: string;
  shelter: string;
  securityLevel: string;
  securityNote: string;
  bestTime: string;
  notes: string;
  howToFind: string;
  lat: number;
  lng: number;
  approximateLocation: boolean;
}

/**
 * Corrects a spot's details. Reviewers fix typos and mis-tagged obstacles;
 * status and media are changed by their own calls.
 */
export async function updateSpotDetails(
  spotId: string,
  edits: SpotEdits
): Promise<void> {
  if (!isInNigeria(edits.lat, edits.lng)) {
    throw new Error('That pin is outside Nigeria.');
  }

  const supabase = createClient();
  const { error } = await supabase
    .from('spots')
    .update({
      name: edits.name.trim(),
      area: edits.area.trim(),
      obstacles: edits.obstacles,
      surface: edits.surface,
      shelter: edits.shelter,
      security_level: edits.securityLevel,
      security_note: edits.securityNote.trim(),
      best_time: edits.bestTime.trim(),
      notes: edits.notes.trim(),
      how_to_find: edits.howToFind.trim(),
      lat: edits.lat,
      lng: edits.lng,
      approximate_location: edits.approximateLocation,
    })
    .eq('id', spotId);

  if (error) throw new Error(error.message);
  await refreshPublicSpotPages(spotId);
}
