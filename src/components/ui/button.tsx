import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,border-color,filter,transform] duration-fast focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97] motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        // Ink is the everyday button. Orange is kept for the one thing Sesh is
        // about, a live session: use variant="live" for start, join and share.
        default: 'bg-foreground text-background hover:bg-foreground/85',
        live: 'bg-accent text-accent-foreground hover:brightness-105',
        destructive:
          'bg-destructive text-destructive-foreground hover:brightness-105',
        outline:
          'border border-foreground/25 text-foreground bg-transparent hover:border-foreground/60 hover:bg-foreground/5',
        secondary:
          'bg-surface border border-border text-foreground hover:bg-secondary',
        ghost: 'bg-transparent hover:bg-foreground/5',
        link: 'text-foreground underline underline-offset-4 decoration-foreground/30 hover:decoration-foreground',
      },
      size: {
        default: 'min-h-[44px] px-5 py-2.5 text-sm rounded-full',
        sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-full',
        lg: 'min-h-[48px] px-8 text-base rounded-full',
        icon: 'min-h-[44px] w-[44px] rounded-full p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };