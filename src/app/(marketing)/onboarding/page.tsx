'use client';

import { MapPin, Check, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MarketingNav from '@/components/MarketingNav';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/AuthProvider';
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

const OBSTACLE_OPTIONS: Obstacle[] = [
  'Stairs',
  'Ramp',
  'Rail',
  'Ledge',
  'Gap',
  'Flatground',
  'Bank',
  'Manual pad',
  'Bowl',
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

  // Show loading state while auth is initializing
  if (!ready) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <MarketingNav />
        <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
          <div className="w-full max-w-sm animate-stagger-fade-in">
            <div className="rounded-[12px] border bg-surface p-8 card-hover hover-lift-sm stagger-1 animate-fade-in-up">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-accent mx-auto mb-4 animate-pulse">
                <MapPin className="h-6 w-6 text-accent" />
              </div>
              <p className="text-center text-sm text-muted">Loading…</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect to login via useEffect
  }

  if (user.onboardingCompleted) {
    return null; // Will redirect to explore via useEffect
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16 animate-fade-in-up">
        <div className="w-full max-w-md animate-stagger-fade-in">
          <div className="rounded-[12px] border bg-surface p-8 card-hover hover-lift-sm stagger-1 animate-fade-in-up">
            {/* Logo */}
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-accent mx-auto mb-6 stagger-2 animate-fade-in-up">
              <MapPin className="h-6 w-6 text-accent" />
            </div>

            {/* Heading */}
            <div className="text-center stagger-3 animate-fade-in-up">
              <h1 className="text-2xl font-bold font-display">Set up your profile</h1>
              <p className="mt-2 text-sm text-muted max-w-xs mx-auto">
                This helps other skaters at a spot know who is there. You can change it any time in Profile.
              </p>
            </div>

            {/* Progress indicator */}
            <div className="mt-6 flex items-center justify-center gap-2 stagger-4 animate-fade-in-up">
              <span className={cn(
                'h-2 w-2 rounded-full transition-colors duration-fast',
                selectedStance ? 'bg-accent' : 'bg-border'
              )} />
              <span className="h-px w-12 bg-border" />
              <span className={cn(
                'h-2 w-2 rounded-full transition-colors duration-fast',
                selectedLevel ? 'bg-accent' : 'bg-border'
              )} />
              <span className="h-px w-12 bg-border" />
              <span className={cn(
                'h-2 w-2 rounded-full transition-colors duration-fast',
                selectedObstacles.length > 0 ? 'bg-accent' : 'bg-border'
              )} />
            </div>

            {/* Stance Selection */}
            <fieldset className="mt-8 stagger-5 animate-fade-in-up">
              <legend className="text-sm font-medium mb-4">What&apos;s your stance?</legend>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Stance">
                {STANCE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selectedStance === option.value}
                    onClick={() => handleStanceSelect(option.value)}
                    className={cn(
                      'relative rounded-[12px] border p-4 text-left transition-all duration-fast press-scale hover-lift-sm min-h-[100px]',
                      selectedStance === option.value
                        ? 'border-accent bg-accent/5 shadow-[0_0_0_1px_var(--accent)]'
                        : 'border-border bg-background hover:border-accent/30 hover:bg-surface-elevated'
                    )}
                    style={{ minHeight: '100px' }}
                  >
                    <span className="font-semibold font-display block mb-1">{option.label}</span>
                    <span className="text-sm text-muted block whitespace-normal break-words">{option.description}</span>
                    {selectedStance === option.value && (
                      <span className="absolute top-3 right-3 animate-scale-in">
                        <Check className="h-5 w-5 text-accent" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Stance Help */}
            <p className="mt-3 text-center text-xs text-muted stagger-6 animate-fade-in-up">
              Not sure? Imagine sliding on a smooth floor in socks. The foot you&apos;d put forward is your lead foot:
              left is Regular, right is Goofy.
            </p>

            {/* Level Selection */}
            <fieldset className="mt-8 stagger-7 animate-fade-in-up">
              <legend className="text-sm font-medium mb-4">What&apos;s your level?</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" role="radiogroup" aria-label="Skill level">
                {LEVEL_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selectedLevel === option.value}
                    onClick={() => handleLevelSelect(option.value)}
                    className={cn(
                      'relative rounded-[12px] border p-3 text-center transition-all duration-fast press-scale hover-lift-sm min-h-[90px] flex flex-col justify-center',
                      selectedLevel === option.value
                        ? 'border-accent bg-accent/5 shadow-[0_0_0_1px_var(--accent)]'
                        : 'border-border bg-background hover:border-accent/30 hover:bg-surface-elevated'
                    )}
                    style={{ minHeight: '90px' }}
                  >
                    <span className="font-semibold font-display block mb-1">{option.label}</span>
                    <span className="text-xs text-muted leading-relaxed whitespace-normal break-words">{option.description}</span>
                    {selectedLevel === option.value && (
                      <span className="absolute top-2 right-2 animate-scale-in">
                        <Check className="h-4 w-4 text-accent" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Preferred obstacles */}
            <fieldset className="mt-8 stagger-8 animate-fade-in-up">
              <legend className="text-sm font-medium mb-1">What do you like to skate?</legend>
              <p className="mb-4 text-xs text-muted">
                Optional. We use this to suggest spots that suit you.
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Preferred obstacles">
                {OBSTACLE_OPTIONS.map((obstacle) => {
                  const isSelected = selectedObstacles.includes(obstacle);
                  return (
                    <button
                      key={obstacle}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleObstacle(obstacle)}
                      className={cn(
                        'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-fast press-scale',
                        isSelected
                          ? 'border-accent bg-accent text-accent-foreground shadow-sm'
                          : 'border-border bg-background hover:border-accent/30 hover:bg-surface-elevated'
                      )}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      {obstacle}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Buttons */}
            <div className="mt-8 space-y-3 stagger-8 animate-fade-in-up">
              <Button
                type="button"
                onClick={handleContinue}
                disabled={!canContinue || saving}
                className="w-full rounded-full press-scale hover-lift"
              >
                {saving ? 'Saving…' : 'Continue'}
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={handleSkip}
                className="w-full rounded-full press-scale"
              >
                Skip for now
              </Button>
            </div>

            {/* Privacy Note */}
            <p className="mt-4 text-center text-xs text-muted stagger-9 animate-fade-in-up">
              Other skaters only see this if you turn on Show me by name in Settings.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}