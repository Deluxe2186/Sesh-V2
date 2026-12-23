'use client';

import { useCallback, useEffect, useState } from 'react';
import { Clock, CheckCircle, FileText, Send, Trash2, Loader2, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getUserSubmissions, submitSpot, deleteDraft, getDraft } from '@/lib/api.client';
import { useAuth } from '@/components/AuthProvider';
import { SpotSubmission, SubmissionStatus } from '@/types';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<SubmissionStatus, { label: string; icon: LucideIcon; tone: string }> = {
  draft: { label: 'Draft', icon: FileText, tone: 'text-muted' },
  ready_to_send: { label: 'Ready to send', icon: Send, tone: 'text-foreground' },
  pending_review: { label: 'Being reviewed', icon: Clock, tone: 'text-muted' },
  approved: { label: 'On the map', icon: CheckCircle, tone: 'text-live' },
};

interface MySubmissionsProps {
  className?: string;
  /** Lets the page switch to the Add Spot tab, which the URL alone cannot do
   *  when the draft id is already in it. */
  onEditDraft?: (id: string) => void;
}

export default function MySubmissions({ className, onEditDraft }: MySubmissionsProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<SpotSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    if (!user) return;
    try {
      const data = await getUserSubmissions(user.id);
      setSubmissions(data);
    } catch (error) {
      console.error('Failed to load submissions:', error);
      toast.error('Failed to load submissions');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadSubmissions();
    }
  }, [loadSubmissions, user]);

  const handleSendNow = async (submission: SpotSubmission) => {
    setSubmittingId(submission.id);
    try {
      await submitSpot(submission);
      toast.success('Submitted for review');
      loadSubmissions();
    } catch (error) {
      console.error('Failed to submit:', error);
      // Say what actually went wrong; the generic line hid real validation
      // failures, exactly as it did in the wizard.
      toast.error(
        error instanceof Error ? error.message : 'Failed to submit for review'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    if (!confirm('Delete this draft?')) return;
    setDeletingId(id);
    try {
      await deleteDraft(id);
      toast.success('Draft deleted');
      loadSubmissions();
    } catch (error) {
      console.error('Failed to delete draft:', error);
      toast.error('Failed to delete draft');
    } finally {
      setDeletingId(null);
    }
  };

  const handleEditDraft = async (id: string) => {
    const draft = await getDraft(id);
    if (!draft) {
      toast.error("Couldn't open that draft. It may have been deleted.");
      return;
    }
    // Tell the page directly: pushing the same ?draft= twice changes nothing,
    // so relying on the URL left the second click looking dead.
    onEditDraft?.(id);
    router.push(`/add-spot?draft=${id}`);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className={cn('flex flex-col gap-3', className)} role="status" aria-label="Loading your submissions">
        {[1, 2, 3].map((i) => (
          <div key={i} className="shimmer h-20 rounded-[20px]" />
        ))}
      </div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className={className}>
        <h2 className="font-display text-xl font-bold">Nothing sent yet</h2>
        <p className="mt-1 text-[15px] text-muted">
          Spots you add, and drafts you save for later, show up here with their status.
        </p>
      </div>
    );
  }

  return (
    <ul className={cn('divide-y border-y', className)}>
      {submissions.map((submission) => {
        const { label, icon: Icon, tone } = STATUS_CONFIG[submission.status];
        const isDraft = submission.status === 'draft' || submission.status === 'ready_to_send';
        const busy = submittingId === submission.id || deletingId === submission.id;

        return (
          <li key={submission.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
            <div className="min-w-0 flex-1 basis-56">
              <h3 className="truncate text-base font-semibold">{submission.name}</h3>
              <p className="text-[15px] text-muted">
                {submission.area}, updated {formatDate(submission.updatedAt)}
              </p>
              <p className={cn('mt-1 flex items-center gap-1.5 text-sm font-semibold', tone)}>
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </p>
            </div>

            {isDraft && (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteDraft(submission.id)}
                  disabled={busy}
                  aria-label={`Delete the ${submission.name} draft`}
                  className="text-muted hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={() => handleEditDraft(submission.id)} disabled={busy}>
                  Edit
                </Button>
                <Button onClick={() => handleSendNow(submission)} disabled={busy}>
                  {submittingId === submission.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-label="Sending" />
                  ) : (
                    'Send'
                  )}
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
