'use client';

import { CalendarClock, Check, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import ShareButton from '@/components/ShareButton';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/lib/settings';
import {
  cancelPlan,
  goingLabel,
  planErrorMessage,
  planWhen,
  setRsvp,
  type PlannedSession,
  type RsvpStatus,
} from '@/lib/plans';
import { planShare } from '@/lib/share';
import { cn } from '@/lib/utils';

function namesLine(plan: PlannedSession): string | null {
  const shown = plan.goingNames.slice(0, 3);
  if (shown.length === 0) return null;
  const rest = plan.goingCount - shown.length;
  return rest > 0 ? `${shown.join(', ')} + ${rest} more` : shown.join(', ');
}

export default function PlanCard({
  plan,
  showSpot = false,
  onChanged,
}: {
  plan: PlannedSession;
  /** On Explore the card names the spot; on the spot page it doesn't need to. */
  showSpot?: boolean;
  onChanged: () => void;
}) {
  const { settings } = useSettings();
  const [busy, setBusy] = useState(false);
  const when = planWhen(plan.startsAt);
  const started = new Date(plan.startsAt).getTime() <= Date.now();
  const names = namesLine(plan);

  async function answer(status: RsvpStatus) {
    if (busy || plan.myStatus === status) return;
    setBusy(true);
    try {
      await setRsvp(plan.id, status, settings.showByName);
      if (status === 'going') {
        toast.success(`You're in: ${when}`, { description: "We'll email you before it starts." });
      }
      onChanged();
    } catch (error) {
      toast.error(planErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (busy) return;
    if (!window.confirm('Call off this session? Everyone going will stop getting reminders.')) {
      return;
    }
    setBusy(true);
    try {
      await cancelPlan(plan.id);
      toast('Session called off');
      onChanged();
    } catch (error) {
      toast.error(planErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[12px] border bg-background p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
          <CalendarClock className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold font-display">
            {started ? 'Happening now' : when}
            {showSpot && (
              <>
                {' '}
                <span className="text-muted">at</span>{' '}
                <Link href={`/spot/${plan.spotId}`} className="hover:text-accent">
                  {plan.spotName}
                </Link>
              </>
            )}
          </p>
          <p className="text-sm text-muted">
            <span className="font-medium text-foreground tabular-nums">{goingLabel(plan.goingCount)}</span>
            {names && <> · {names}</>}
          </p>
          {plan.note && <p className="mt-1.5 break-words text-sm">{plan.note}</p>}
          {plan.creatorName && (
            <p className="mt-1 text-xs text-muted">Planned by {plan.creatorName}</p>
          )}
        </div>
        <ShareButton
          iconOnly
          variant="ghost"
          label={`Share the ${when} session`}
          payload={() => planShare(plan, when)}
          className="-mr-2 -mt-1 text-muted hover:text-foreground"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {plan.isMine ? (
          <>
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-accent/10 px-3 text-xs font-semibold text-accent">
              <Check className="h-3.5 w-3.5" />
              Your plan
            </span>
            {!started && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={cancel}
                disabled={busy}
                className="text-muted hover:text-destructive"
              >
                Call it off
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              variant={plan.myStatus === 'going' ? 'default' : 'outline'}
              aria-pressed={plan.myStatus === 'going'}
              onClick={() => answer('going')}
              disabled={busy}
              className="press-scale"
            >
              <Check className="h-3.5 w-3.5" />
              I&apos;m in
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={plan.myStatus === 'not_going'}
              onClick={() => answer('not_going')}
              disabled={busy}
              className={cn(
                'press-scale border border-border',
                plan.myStatus === 'not_going' && 'bg-secondary text-foreground'
              )}
            >
              <X className="h-3.5 w-3.5" />
              Not going
            </Button>
          </>
        )}
      </div>
    </article>
  );
}
