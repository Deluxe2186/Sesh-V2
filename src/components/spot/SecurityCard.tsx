'use client';

import { Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useCallback, useEffect, useState } from 'react';
import { getStoredReports, reportSecurity } from '@/lib/api.client';
import SpotSection from '@/components/spot/SpotSection';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { relativeTime } from '@/lib/time';
import type { SecurityReport, SecurityReportType, Spot } from '@/types';

const REPORT_BUTTONS: { type: SecurityReportType; label: string }[] = [
  { type: 'Security came by', label: 'Security came by' },
  { type: 'Asked to leave', label: 'Asked to leave' },
  { type: 'All clear', label: 'All clear' },
];

function levelIcon(level: Spot['securityLevel']): { text: string; icon: typeof Shield } {
  if (level === 'Low') return { text: 'text-live', icon: ShieldCheck };
  if (level === 'Medium') return { text: 'text-warning', icon: Shield };
  return { text: 'text-danger', icon: ShieldAlert };
}

export default function SecurityCard({ spot }: { spot: Spot }) {
  const [reports, setReports] = useState<SecurityReport[]>(
    spot.securityReports
  );

  useEffect(() => {
    setReports([...getStoredReports(spot.id), ...spot.securityReports]);
  }, [spot]);

  const handleReport = useCallback(
    async (type: SecurityReportType) => {
      const report = await reportSecurity(spot.id, type);
      setReports((prev) => [report, ...prev]);
      toast.success('Thanks, reported');
    },
    [spot.id]
  );

  const { text, icon: Icon } = levelIcon(spot.securityLevel);

  return (
    <SpotSection title="Security">
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-6 w-6 shrink-0', text)} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">
            {spot.securityLevel === 'Low'
              ? 'Usually no hassle'
              : spot.securityLevel === 'Medium'
                ? 'Security comes by sometimes'
                : 'Expect security'}
          </p>
          {spot.securityNote && (
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{spot.securityNote}</p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <p id="security-report-label" className="text-sm font-medium text-muted">
          What&apos;s it like there now?
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="security-report-label">
          {REPORT_BUTTONS.map((btn) => (
            <Button key={btn.type} variant="outline" onClick={() => handleReport(btn.type)}>
              {btn.label}
            </Button>
          ))}
        </div>
      </div>

      {reports.length > 0 ? (
        <ul className="mt-5 flex flex-col" aria-label="Latest reports">
          {reports.slice(0, 3).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-1.5 text-[15px]">
              <span>{r.type}</span>
              <span className="shrink-0 text-sm text-muted">{relativeTime(r.at)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">No reports yet.</p>
      )}
    </SpotSection>
  );
}
