'use client';

import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { cn } from '@/lib/utils';

/** Pick one of a few. Arrow keys move between the options. */
export default function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={label}
      value={value}
      // Radix sends '' when the current option is pressed again; one is always on here.
      onValueChange={(next) => next && onChange(next as T)}
      className={cn('flex min-w-0 rounded-full bg-secondary p-1', className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          className="min-h-[44px] min-w-0 flex-auto truncate rounded-full px-2 text-sm font-semibold text-muted transition-colors hover:text-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"
        >
          {option.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
