'use client';

import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/AuthProvider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { getEmailReminders, setEmailReminders } from '@/lib/plans';

/** Settings card: how Sesh reaches you. */
export default function NotificationSettings() {
  const { user } = useAuth();
  const [emailOn, setEmailOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    getEmailReminders()
      .then((on) => alive && setEmailOn(on))
      .catch(() => alive && setEmailOn(true));
    return () => {
      alive = false;
    };
  }, [user]);

  async function toggleEmail(next: boolean) {
    if (!user) return;
    setEmailOn(next);
    setSaving(true);
    try {
      await setEmailReminders(user.id, next);
      toast.success(next ? 'Session reminders on' : 'Session reminders off');
    } catch {
      setEmailOn(!next);
      toast.error('Could not save that. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="rounded-[12px] card-hover hover-lift-sm stagger-3 animate-fade-in-up">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-accent" />
          Notifications
        </CardTitle>
        <CardDescription>Choose how Sesh lets you know a session is on.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-0">
        <div className="flex items-center justify-between gap-4 rounded-lg px-3 py-2 transition-all duration-fast hover:bg-accent/5">
          <div>
            <p className="font-medium">Session reminders by email</p>
            <p className="text-sm text-muted">
              For sessions you planned or said you&apos;re in for: one email about 2 hours
              before, one when it starts{user?.email ? ` (to ${user.email})` : ''}.
            </p>
          </div>
          <Switch
            checked={emailOn ?? true}
            onCheckedChange={toggleEmail}
            disabled={emailOn === null || saving}
            aria-label="Session reminders by email"
            className="press-scale"
          />
        </div>
      </CardContent>
    </Card>
  );
}
