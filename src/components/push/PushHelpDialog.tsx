'use client';

import { PlusSquare, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** iPhone/iPad in Safari: notifications need Sesh on the home screen first. */
export default function PushHelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Sesh to your home screen</DialogTitle>
          <DialogDescription>
            On iPhone, notifications only work when Sesh is opened from your home screen.
            You&apos;re following this spot already; this switches on the alerts.
          </DialogDescription>
        </DialogHeader>
        <ol className="mt-2 flex flex-col gap-3 text-sm">
          <li className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">1</span>
            <span>
              In Safari, tap <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" />{' '}
              <strong>Share</strong> at the bottom of the screen.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">2</span>
            <span>
              Tap <PlusSquare className="inline h-4 w-4 align-text-bottom" aria-hidden />{' '}
              <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">3</span>
            <span>
              Open Sesh from the new icon, go to <strong>Settings</strong> and turn on
              session alerts. You&apos;ll be asked to allow notifications once.
            </span>
          </li>
        </ol>
        <p className="mt-2 text-xs text-muted">Needs iOS 16.4 or newer.</p>
        <DialogFooter className="mt-2">
          <Button className="rounded-full press-scale" onClick={() => onOpenChange(false)}>
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
