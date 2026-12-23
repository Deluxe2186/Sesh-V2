'use client';

import { cn } from '@/lib/utils';

const STEPS = [
  { id: 1, label: 'Basics' },
  { id: 2, label: 'Obstacles' },
  { id: 3, label: 'Photos' },
  { id: 4, label: 'Review' },
] as const;

interface ProgressIndicatorProps {
  currentStep: number;
  completedSteps?: number[];
  /** Go back to a step that is already done. */
  onStep?: (step: number) => void;
  className?: string;
}

export default function ProgressIndicator({
  currentStep,
  completedSteps = [],
  onStep,
  className,
}: ProgressIndicatorProps) {
  return (
    <nav className={className} aria-label="Add spot progress">
      <ol className="grid grid-cols-4 gap-1.5">
        {STEPS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isDone = !isCurrent && (completedSteps.includes(step.id) || step.id < currentStep);
          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!isDone}
                onClick={() => onStep?.(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Step ${step.id} of ${STEPS.length}: ${step.label}${isDone ? ', done' : ''}`}
                className="group block min-h-[44px] w-full rounded-[8px] pt-2 text-left"
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-colors duration-300',
                    isDone || isCurrent ? 'bg-foreground' : 'bg-foreground/15'
                  )}
                />
                <span
                  className={cn(
                    'mt-2 block truncate text-sm',
                    isCurrent
                      ? 'font-bold text-foreground'
                      : 'font-medium text-muted group-enabled:group-hover:text-foreground group-enabled:group-hover:underline'
                  )}
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
