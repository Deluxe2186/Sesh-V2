'use client';

import { createClient } from '@/lib/supabase/client';
import { isInNigeria } from '@/lib/location';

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

export interface EditRequest {
  id: string;
  spotId: string;
  spotName: string;
  note: string;
  changes: ProposedChanges;
  status: 'open' | 'approved' | 'rejected';
  createdAt: string;
  requestedBy: { name: string; handle: string } | null;
}

export async function submitEditRequest(
  spotId: string,
  changes: ProposedChanges,
  note: string
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to suggest an edit');
  if (Object.keys(changes).length === 0) {
    throw new Error('Nothing has been changed yet');
  }
  if (changes.lat !== undefined && changes.lng !== undefined) {
    if (!isInNigeria(Number(changes.lat), Number(changes.lng))) {
      throw new Error('That pin is outside Nigeria.');
    }
  }

  const { error } = await supabase.from('spot_edit_requests').insert({
    spot_id: spotId,
    requester_id: user.id,
    changes,
    note: note.trim() || null,
  });
  if (error) throw new Error(error.message);
}

type RequestRow = {
  id: string;
  spot_id: string;
  changes: ProposedChanges;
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
      'id, spot_id, changes, note, status, created_at, spots:spot_id (name), profiles:requester_id (name, handle)'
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
  const { error } = await supabase.rpc('apply_spot_edit_request', {
    p_request_id: requestId,
  });
  if (error) throw new Error(error.message);
}

export async function rejectEditRequest(requestId: string): Promise<void> {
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
}
