'use client';

import { useEffect, useState } from 'react';
import { getRecentSessions, type RecentSessionRow } from '@/lib/api.client';
import SpotSection from '@/components/spot/SpotSection';
import { relativeTime } from '@/lib/time';

export default function RecentSessions({ spotId }: { spotId: string }) {
  const [rows, setRows] = useState<RecentSessionRow[]>([]);

  useEffect(() => {
    let active = true;
    getRecentSessions(spotId).then((r) => {
      if (active) setRows(r);
    });
    return () => {
      active = false;
    };
  }, [spotId]);

  if (rows.length === 0) return null;

  return (
    <SpotSection title="Recent sessions">
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-4 py-2 text-[15px]">
            <span className="text-muted">{relativeTime(row.date)}</span>
            <span className="font-semibold">{row.skaterCount} skaters</span>
            <span className="tabular-nums text-muted">{row.durationMin} min</span>
          </li>
        ))}
      </ul>
    </SpotSection>
  );
}
