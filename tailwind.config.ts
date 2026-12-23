import type { Config } from 'tailwindcss';

// Builds a Tailwind colour from a theme colour that supports opacity modifiers.
//
// It reads the colour's channels (--accent-rgb: 255 90 31, set next to each
// colour in globals.css) as rgb(r g b / alpha). This used color-mix(), but
// Tailwind passes an opacity even to plain classes like bg-accent, so every
// colour in the app became color-mix(), which phones on Chrome before 111 or
// Samsung Internet before 21 throw away: no backgrounds, no accent, no greys.
function cssVarColor(name: string) {
  return ({ opacityValue }: { opacityValue?: string }) => {
    if (opacityValue === undefined) return `rgb(var(--${name}-rgb))`;
    return `rgb(var(--${name}-rgb) / ${opacityValue})`;
  };
}

const colorNames = [
  'background',
  'surface',
  'foreground',
  'muted',
  'muted-foreground',
  'border',
  'input',
  'ring',
  'accent',
  'accent-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'destructive',
  'destructive-foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'live',
  'warning',
  'danger',
] as const;

type ColorName = typeof colorNames[number];

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // Tailwind 3.3 has no 15, 35... steps, and drops classes that use them.
      opacity: { 15: '0.15', 85: '0.85' },
      fontFamily: {
        display: ['var(--font-archivo)', 'sans-serif'],
        sans: ['var(--font-archivo)', 'sans-serif'],
      },
      // Orange words need a darker orange than orange fills do to stay
      // readable on a light page, so text-accent has its own colour.
      textColor: {
        accent: cssVarColor('accent-text') as unknown as string,
        live: cssVarColor('live-text') as unknown as string,
        warning: cssVarColor('warning-text') as unknown as string,
      },
      // Every colour comes from a CSS variable (so light/dark switching works).
      // The function form is required so opacity modifiers such as bg-accent/20
      // become real transparent tints. A plain 'var(--x)' string makes Tailwind
      // 3 ignore the "/20" and paint the colour fully solid, which hid text and
      // switches.
      // @ts-expect-error - Tailwind's types don't recognize function-based colors, but this works at runtime
      colors: colorNames.reduce<Record<ColorName, ReturnType<typeof cssVarColor>>>((acc, name) => {
        acc[name] = cssVarColor(name);
        return acc;
      }, {} as Record<ColorName, ReturnType<typeof cssVarColor>>),
      borderRadius: {
        DEFAULT: '12px',
        card: '12px',
        pill: '9999px',
      },
    },
  },
  // Dialogs, menus and selects already use its animate-in classes.
  plugins: [require('tailwindcss-animate')],
};
export default config;
