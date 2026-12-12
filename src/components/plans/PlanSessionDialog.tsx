'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useSettings } from '@/lib/settings';
import {
  PLAN_MAX_DAYS_AHEAD,
  PLAN_NOTE_MAX,
  createPlan,
  planErrorMessage,
  planWhen,
  watDate,
  watToIso,
} from '@/lib/plans';

/** The next whole hour in Lagos time, at least 30 minutes away, as "HH:00". */
function defaultTime(now: Date): { date: string; time: string } {
  const next = new Date(now.getTime() + 90 * 60_000);
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(next);
  return { date: watDate(next), time: `${hour}:00` };
}

export default function PlanSessionDialog({
  spot,
  open,
  onOpenChange,
  onCreated,
}: {
  spot: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const { settings } = useSettings();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [showName, setShowName] = useState(settings.showByName);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = defaultTime(new Date());
    setDate(d.date);
    setTime(d.time);
    setNote('');
    setShowName(settings.showByName);
  }, [open, settings.showByName]);

  const limits = useMemo(() => {
    const now = new Date();
    return {
      min: watDate(now),
      max: watDate(new Date(now.getTime() + PLAN_MAX_DAYS_AHEAD * 86_400_000)),
    };
    // Recomputed whenever the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const iso = watToIso(date, time);
  const problem = (() => {
    if (!iso) return 'Pick a day and a time.';
    const at = new Date(iso).getTime();
    if (at <= Date.now()) return 'That time has already passed.';
    if (at > Date.now() + PLAN_MAX_DAYS_AHEAD * 86_400_000) {
      return `Plans can be up to ${PLAN_MAX_DAYS_AHEAD} days ahead.`;
    }
    return null;
  })();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!iso || problem) return;
    setSaving(true);
    try {
      await createPlan({ spotId: spot.id, startsAt: iso, note, showName });
      toast.success(`Planned: ${planWhen(iso)} at ${spot.name}`, {
        description: "We'll email you a reminder. Share it so your crew comes through.",
      });
      onOpenChange(false);
      onCreated();
    } catch (error) {
      toast.error(planErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Plan a session at {spot.name}</DialogTitle>
            <DialogDescription>
              Pick a time in Lagos time (WAT). Skaters can say they&apos;re in, and
              everyone going gets a reminder.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-date">Day</Label>
              <Input
                id="plan-date"
                type="date"
                required
                min={limits.min}
                max={limits.max}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-time">Time (WAT)</Label>
              <Input
                id="plan-time"
                type="time"
                required
                step={300}
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
          </div>
          <p className="mt-2 min-h-[20px] text-sm text-muted" aria-live="polite">
            {problem ?? (iso ? `${planWhen(iso)} at ${spot.name}` : '')}
          </p>

          <div className="mt-3 flex flex-col gap-1.5">
            <Label htmlFor="plan-note">
              Note <span className="font-normal text-muted">Optional</span>
            </Label>
            <Textarea
              id="plan-note"
              rows={2}
              maxLength={PLAN_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value.replace(/[\r\n]+/g, ' '))}
              placeholder="Filming lines, bring a broom..."
            />
            <span className="self-end text-xs text-muted tabular-nums">
              {note.length}/{PLAN_NOTE_MAX}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between gap-4 rounded-[12px] border px-3 py-2">
            <div>
              <p className="text-sm font-medium">Show my name on this plan</p>
              <p className="text-xs text-muted">
                Off: skaters only see how many are going.
              </p>
            </div>
            <Switch
              checked={showName}
              onCheckedChange={setShowName}
              aria-label="Show my name on this plan"
            />
          </div>

          <DialogFooter className="mt-5 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full press-scale"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-full press-scale"
              disabled={saving || Boolean(problem)}
            >
              {saving ? 'Saving...' : 'Plan it'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
