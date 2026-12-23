'use client';

import { EyeOff } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useSettings } from '@/lib/settings';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/AuthProvider';

export default function GhostModeToggle() {
  const { settings, toggle } = useSettings();
  const { user } = useAuth();
  const ghost = settings.ghostMode;

  // Guests can't join sessions, so there is nothing for them to hide from.
  if (!user) return null;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => toggle('ghostMode')}
            aria-pressed={ghost}
            aria-label="Ghost mode"
            data-tour="ghost-toggle"
            className={cn(
              'inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors',
              ghost ? 'bg-foreground text-background' : 'text-foreground hover:bg-secondary'
            )}
          >
            <EyeOff className="h-4 w-4" />
            <span className="hidden sm:inline">{ghost ? 'Ghost on' : 'Ghost'}</span>
          </button>
        </TooltipTrigger>
        {ghost && (
          <TooltipContent side="bottom">
            You are hidden from live sessions
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
