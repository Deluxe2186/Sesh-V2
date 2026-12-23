'use client';

import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import ObstaclePicker from '@/components/line/ObstaclePicker';
import MarketingNav from '@/components/MarketingNav';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/AuthProvider';
import SeshLoader from '@/components/SeshLoader';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { markTourPending } from '@/lib/tour';
import type { Obstacle } from '@/types';

type Stance = 'Regular' | 'Goofy';
type Level = 'Beginner' | 'Intermediate' | 'Advanced';

interface StanceOption {
  value: Stance;
  label: string;
  description: string;
}

interface LevelOption {
  value: Level;
  label: string;
  description: string;
}

const STANCE_OPTIONS: StanceOption[] = [
  {
    value: 'Regular',
    label: 'Regular',
    description: 'Left foot forward',
  },
  {
    value: 'Goofy',
    label: 'Goofy',
    description: 'Right foot forward',
  },
];

const LEVEL_OPTIONS: LevelOption[] = [
  {
    value: 'Beginner',
    label: 'Beginner',
    description: 'Learning the basics',
  },
  {
    value: 'Intermediate',
    label: 'Intermediate',
    description: 'Comfortable with ollies and some tricks',
  },
  {
    value: 'Advanced',
    label: 'Advanced',
    description: 'Landing tricks on stairs and rails',
  },
];

export default function OnboardingPage() {
  const { user, ready, updateProfile } = useAuth();
  const router = useRouter();
  const [selectedStance, setSelectedStance] = useState<Stance | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [selectedObstacles, setSelectedObstacles] = useState<Obstacle[]>([]);
  const [saving, setSaving] = useState(false);

  // Guard: redirect if not signed in (wait for auth to be ready)
  useEffect(() => {
    if (ready && user === null) {
      router.push('/login');
    }
  }, [ready, user, router]);

  // Guard: redirect if onboarding already completed (wait for auth to be ready)
  useEffect(() => {
    if (ready && user?.onboardingCompleted) {
      router.push('/explore');
    }
  }, [ready, user, router]);

  // Check if onboarding was skipped before
  useEffect(() => {
    if (ready && typeof window !== 'undefined') {
      const skippedFlag = localStorage.getItem('sesh-onboarding-skipped');
      if (skippedFlag === 'true') {
        router.push('/explore');
      }
    }
  }, [ready, router]);

  const handleStanceSelect = (stance: Stance) => {
    setSelectedStance(stance);
  };

  const handleLevelSelect = (level: Level) => {
    setSelectedLevel(level);
  };

  const toggleObstacle = (obstacle: Obstacle) => {
    setSelectedObstacles((current) =>
      current.includes(obstacle)
        ? current.filter((o) => o !== obstacle)
        : [...current, obstacle]
    );
  };

  const canContinue = selectedStance !== null && selectedLevel !== null;

  const handleContinue = async () => {
    if (!canContinue || !user) return;
    setSaving(true);
    try {
      const result = await updateProfile({
        stance: selectedStance!,
        level: selectedLevel!,
        preferred_obstacles: selectedObstacles,
        onboardingCompleted: true,
      });
      if (result.success) {
        toast.success('Profile saved');
        markTourPending();
        router.push('/explore');
        router.refresh();
      } else {
        toast.error(result.error || 'Failed to save profile');
      }
    } catch {
      toast.error('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('sesh-onboarding-skipped', 'true');
    }
    markTourPending();
    router.push('/explore');
    router.refresh();
  };

  // While auth starts up, and while a guest or an already onboarded skater
  // is being sent on, show the loading screen rather than a blank page.
  if (!ready || !user || user.onboardingCompleted) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <MarketingNav />
        <main className="flex flex-1 items-center justify-center px-6">
          <SeshLoader />
        </main>
      </div>
    );
  }

  return (
    <AuthShell
      wide
      title="How do you skate?"
      intro="It helps other skaters at a spot know who is there. You can change it any time in Profile."
    >
      <div className="flex flex-col gap-10">
        <Choice
          legend="Stance"
          options={STANCE_OPTIONS}
          value={selectedStance}
          onChange={handleStanceSelect}
          columns="grid-cols-2"
          hint="Not sure? Imagine sliding on a smooth floor in socks. The foot you'd put forward is your lead foot: left is Regular, right is Goofy."
        />
        <Choice
          legend="Level"
          options={LEVEL_OPTIONS}
          value={selectedLevel}
          onChange={handleLevelSelect}
          columns="sm:grid-cols-3"
        />

        <div>
          <h2 id="onboarding-obstacles" className="font-display text-lg font-bold">
            What do you like to skate?
          </h2>
          <p className="mb-3 mt-0.5 text-[15px] text-muted">
            Optional. We use this to suggest spots that suit you.
          </p>
          <ObstaclePicker
            labelledBy="onboarding-obstacles"
            value={selectedObstacles}
            onToggle={toggleObstacle}
          />
        </div>

        <div>
          <Button
            type="button"
            size="lg"
            onClick={handleContinue}
            disabled={!canContinue || saving}
            className="w-full"
          >
            {saving ? 'Saving…' : canContinue ? 'Continue' : 'Pick a stance and level to continue'}
          </Button>
          <Button type="button" variant="ghost" onClick={handleSkip} className="mt-2 w-full">
            Skip for now
          </Button>
          <p className="mt-4 text-center text-sm text-muted">
            Other skaters only see this if you turn on Show me by name in Settings.
          </p>
        </div>
      </div>
    </AuthShell>
  );
}

function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
  columns,
  hint,
}: {
  legend: string;
  options: { value: T; label: string; description: string }[];
  value: T | null;
  onChange: (value: T) => void;
  columns: string;
  hint?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 font-display text-lg font-bold">{legend}</legend>
      <ToggleGroupPrimitive.Root
        type="single"
        aria-label={legend}
        value={value ?? ''}
        onValueChange={(next) => next && onChange(next as T)}
        className={cn('grid gap-2', columns)}
      >
        {options.map((option) => (
          <ToggleGroupPrimitive.Item
            key={option.value}
            value={option.value}
            className="group rounded-[18px] bg-secondary p-4 text-left transition-colors hover:bg-foreground/15 data-[state=on]:bg-foreground data-[state=on]:text-background"
          >
            <span className="block text-base font-bold">{option.label}</span>
            <span className="mt-0.5 block text-[15px] leading-snug text-muted group-data-[state=on]:text-background/80">
              {option.description}
            </span>
          </ToggleGroupPrimitive.Item>
        ))}
      </ToggleGroupPrimitive.Root>
      {hint && <p className="mt-3 text-[15px] text-muted">{hint}</p>}
    </fieldset>
  );
}
