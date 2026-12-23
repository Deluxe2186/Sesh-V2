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
import { REPORT_REASONS, submitReport, type ReportReason } from '@/lib/moderation';
import { cn } from '@/lib/utils';

/**
 * One dialog for reporting a person or a spot. `subject` is what the person
 * is reporting, shown so they can see they picked the right thing.
 */
export default function ReportDialog({
  open,
  onOpenChange,
  subject,
  reportedUserId,
  spotId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: string;
  reportedUserId?: string;
  spotId?: string;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [sending, setSending] = useState(false);

  function reset() {
    setReason(null);
    setDetail('');
    setSending(false);
  }

  async function handleSubmit() {
    if (!reason) return;
    setSending(true);
    try {
      await submitReport({ reportedUserId, spotId, reason, detail });
      toast.success('Report sent. Thank you, we will look into it.');
      onOpenChange(false);
      reset();
    } catch (error) {
      setSending(false);
      toast.error(error instanceof Error ? error.message : 'Could not send that');
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Report {subject}</DialogTitle>
          <DialogDescription>
            This goes to the Sesh team. Nobody is told you reported them.
          </DialogDescription>
        </DialogHeader>

        <fieldset>
          <legend className="mb-3 text-sm font-medium">What is wrong?</legend>
          <div className="flex flex-wrap gap-2">
            {REPORT_REASONS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={reason === option}
                onClick={() => setReason(option)}
                className={cn(
                  'min-h-[40px] rounded-full border px-3.5 text-sm font-medium transition-all duration-fast press-scale',
                  reason === option
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-background hover:border-accent/40'
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <Label htmlFor="report-detail" className="text-sm font-medium">
            Anything else? <span className="font-normal text-muted">Optional</span>
          </Label>
          <Textarea
            id="report-detail"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            rows={3}
            maxLength={500}
            className="mt-2"
            placeholder="What happened, and when."
          />
        </div>

        <DialogFooter className="mt-2 gap-2 sm:gap-2">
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
            disabled={!reason || sending}
          >
            {sending ? 'Sending…' : 'Send report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
