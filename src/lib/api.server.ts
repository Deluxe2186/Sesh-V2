import { cache } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  SecurityReportType,
  Spot,
} from '@/types';

/**
 * Spots are public, so the server reads them with the anon key and no
 * cookies. Reading cookies() here used to make /explore and every /spot page
 * dynamic, which silently switched off `revalidate = 60`: each click waited
 * for a fresh server render plus an auth round-trip and six Supabase queries.
 * Without cookies Netlify serves the cached page and links can prefetch it.
 *
 * A signed-in user's own pending spots are not public; the browser adds those
 * (see ExploreClient and PendingSpotFallback).
 */
// No generated database types in this project, so rows are loosely typed,
// as they are with the browser client.
let publicClient: SupabaseClient<any, 'public', any> | null = null;
function getPublicSupabase() {
  if (!publicClient) {
    publicClient = createClient<any, 'public', any>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    );
  }
  return publicClient;
}

const EMPTY_STATS = {
  weeklyVisits: 0,
  lastActive: null,
  busyByTime: { morning: 0, afternoon: 0, evening: 0, night: 0 },
  busyByDay: [0, 0, 0, 0, 0, 0, 0],
};

/**
 * Map database spot row to Spot type with computed stats
 */
async function mapSpotRow(
  spot: {
    id: string;
    name: string;
    area: string;
    lat: number;
    lng: number;
    obstacles: string[];
    surface: string;
    best_time: string;
    notes: string;
    how_to_find: string;
    shelter: string;
    security_level: string;
    security_note: string;
    tips: string[];
    verified: boolean;
    approximate_location: boolean;
    status: string;
    created_by: string | null;
    created_at: string;
    updated_at: string;
  },
  stats: {
    weeklyVisits: number;
    lastActive: string | null;
    busyByTime: { morning: number; afternoon: number; evening: number; night: number };
    busyByDay: number[];
  },
  liveCount: number,
  securityReports: { id: string; type: string; created_at: string }[],
  media: Spot['media'] = []
): Promise<Spot> {
  return {
    id: spot.id,
    name: spot.name,
    area: spot.area,
    lat: spot.lat,
    lng: spot.lng,
    obstacles: spot.obstacles as Spot['obstacles'],
    surface: spot.surface as Spot['surface'],
    bestTime: spot.best_time,
    notes: spot.notes,
    verified: spot.verified,
    liveCount,
    weeklyVisits: stats.weeklyVisits,
    lastActive: stats.lastActive || spot.updated_at,
    securityLevel: spot.security_level as Spot['securityLevel'],
    securityNote: spot.security_note,
    securityReports: securityReports.map((r) => ({
      id: r.id,
      type: r.type as SecurityReportType,
      at: r.created_at,
    })),
    shelter: spot.shelter as Spot['shelter'],
    tips: spot.tips,
    busyByTime: stats.busyByTime,
    busyByDay: stats.busyByDay,
    media,
  };
}

// Server-side versions for Server Components
export async function getSpotsServer(): Promise<Spot[]> {
  const supabase = getPublicSupabase();

  try {
    const { data: spots, error } = await supabase
      .from('spots')
      .select('*')
      .eq('status', 'approved')
      .order('name');
    if (error) throw error;
    if (!spots || spots.length === 0) return [];

    const spotIds = spots.map((s) => s.id as string);

    // First image per spot for list thumbnails. The crop columns need
    // migration 0019, so fall back to a plain query if they are missing.
    type ThumbRow = {
      id: string;
      spot_id: string;
      path: string;
      focus_x?: number | null;
      focus_y?: number | null;
      zoom?: number | null;
    };
    const loadThumbs = async (): Promise<ThumbRow[] | null> => {
      const withCrop = await supabase
        .from('spot_media')
        .select('id, spot_id, path, focus_x, focus_y, zoom')
        .in('spot_id', spotIds)
        .eq('kind', 'image')
        .order('position', { ascending: true, nullsFirst: false })
        .order('created_at');
      if (!withCrop.error) return withCrop.data as ThumbRow[] | null;
      const plain = await supabase
        .from('spot_media')
        .select('id, spot_id, path')
        .in('spot_id', spotIds)
        .eq('kind', 'image')
        .order('created_at');
      return plain.data as ThumbRow[] | null;
    };

    // Everything below only needs the spot ids, so ask for it all at once.
    const [liveCountsResult, reportsResult, thumbRows, statsList] = await Promise.all([
      supabase.from('spot_live_counts').select('spot_id, live_count').in('spot_id', spotIds),
      supabase.from('security_reports').select('id, spot_id, type, created_at').in('spot_id', spotIds),
      loadThumbs(),
      Promise.all(
        spotIds.map(async (id) => {
          const { data } = await supabase.rpc('spot_stats', { p_spot_id: id });
          return data;
        })
      ),
    ]);

    const liveCountMap = new Map(
      (liveCountsResult.data ?? []).map((lc) => [lc.spot_id as string, lc.live_count as number])
    );
    const reportsMap = new Map<string, { id: string; type: string; created_at: string }[]>();
    (reportsResult.data ?? []).forEach((r) => {
      const arr = reportsMap.get(r.spot_id) || [];
      arr.push({ id: r.id, type: r.type, created_at: r.created_at });
      reportsMap.set(r.spot_id, arr);
    });
    const thumbMap = new Map<string, Spot['media']>();
    thumbRows?.forEach((m) => {
      if (thumbMap.has(m.spot_id)) return;
      thumbMap.set(m.spot_id, [
        {
          id: m.id,
          kind: 'image',
          url: supabase.storage.from('spot-media').getPublicUrl(m.path).data.publicUrl,
          focusX: Number(m.focus_x ?? 50),
          focusY: Number(m.focus_y ?? 50),
          zoom: Number(m.zoom ?? 1),
        },
      ]);
    });

    return Promise.all(
      spots.map((spot, i) =>
        mapSpotRow(
          spot,
          statsList[i] || EMPTY_STATS,
          liveCountMap.get(spot.id) || 0,
          reportsMap.get(spot.id) || [],
          thumbMap.get(spot.id) || []
        )
      )
    );
  } catch {
    return [];
  }
}

type MediaRow = {
  id: string;
  kind: string;
  path: string;
  focus_x?: number | null;
  focus_y?: number | null;
  zoom?: number | null;
};

/**
 * A spot's photos and videos in the order admins set (migration 0027), then
 * upload order. Falls back to upload order alone if that column is missing.
 */
async function loadSpotMedia(
  supabase: ReturnType<typeof getPublicSupabase>,
  id: string
): Promise<{ data: MediaRow[] | null }> {
  const ordered = await supabase
    .from('spot_media')
    .select('id, kind, path, focus_x, focus_y, zoom')
    .eq('spot_id', id)
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at');
  if (!ordered.error) return { data: ordered.data as MediaRow[] | null };
  const plain = await supabase
    .from('spot_media')
    .select('id, kind, path, focus_x, focus_y, zoom')
    .eq('spot_id', id)
    .order('created_at');
  return { data: plain.data as MediaRow[] | null };
}

/**
 * One approved spot. Wrapped in cache() so generateMetadata and the page
 * share a single load per request.
 */
export const getSpotServer = cache(async (id: string): Promise<Spot | undefined> => {
  const supabase = getPublicSupabase();

  try {
    const [spotResult, liveCountResult, reportsResult, mediaResult, statsResult] =
      await Promise.all([
        supabase.from('spots').select('*').eq('id', id).eq('status', 'approved').maybeSingle(),
        supabase.from('spot_live_counts').select('live_count').eq('spot_id', id).maybeSingle(),
        supabase.from('security_reports').select('id, type, created_at').eq('spot_id', id),
        loadSpotMedia(supabase, id),
        supabase.rpc('spot_stats', { p_spot_id: id }),
      ]);

    const spot = spotResult.data;
    if (spotResult.error || !spot) return undefined;

    const media = (mediaResult.data ?? []).map((m) => ({
      id: m.id as string,
      kind: m.kind as 'image' | 'video',
      focusX: Number(m.focus_x ?? 50),
      focusY: Number(m.focus_y ?? 50),
      zoom: Number(m.zoom ?? 1),
      url: supabase.storage.from('spot-media').getPublicUrl(m.path as string).data.publicUrl,
    }));

    return mapSpotRow(
      spot,
      statsResult.data || EMPTY_STATS,
      liveCountResult.data?.live_count || 0,
      reportsResult.data || [],
      media
    );
  } catch {
    return undefined;
  }
});

/** Ids of every approved spot, so their pages can be built ahead of time. */
export async function getSpotIdsServer(): Promise<string[]> {
  try {
    const { data } = await getPublicSupabase()
      .from('spots')
      .select('id')
      .eq('status', 'approved');
    return (data ?? []).map((row) => row.id as string);
  } catch {
    return [];
  }
}
