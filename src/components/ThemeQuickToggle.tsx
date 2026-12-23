'use client';

import { Moon, Sun, Monitor } from 'lucide-react';
import { useSettings } from '@/lib/settings';

export default function ThemeQuickToggle() {
  const { settings, update } = useSettings();
  function cycleTheme() {
    const modes: Array<'light' | 'dark' | 'auto'> = ['light', 'dark', 'auto'];
    const currentIndex = modes.indexOf(settings.theme);
    const nextIndex = (currentIndex + 1) % modes.length;
    const nextMode = modes[nextIndex];
    update({ theme: nextMode });
  }

  const getIcon = () => {
    switch (settings.theme) {
      case 'light':
        return <Sun className="h-4 w-4" />;
      case 'dark':
        return <Moon className="h-4 w-4" />;
      case 'auto':
        return <Monitor className="h-4 w-4" />;
    }
  };

  const getAriaLabel = () => {
    switch (settings.theme) {
      case 'light':
        return 'Switch to dark mode';
      case 'dark':
        return 'Switch to auto mode';
      case 'auto':
        return 'Switch to light mode';
    }
  };

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={getAriaLabel()}
      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary"
    >
      {getIcon()}
    </button>
  );
}