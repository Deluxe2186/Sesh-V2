import { cn } from '@/lib/utils';

/**
 * The drawn loading screen: the sesh board rolls along a curb and kickflips
 * over a rock. Use it wherever the site is waiting, so people never look at a
 * blank screen.
 *
 * Light and dark mode each have their own drawing, chosen in globals.css, so
 * only the one on screen is downloaded. With reduced motion on, a still frame
 * is shown instead. It has no hooks, so it works in server and client code.
 */
export default function SeshLoader({
  label = 'Loading the session…',
  fullScreen = false,
  className,
}: {
  label?: string;
  /** Fill the whole viewport, for when nothing else is on screen yet. */
  fullScreen?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-center',
        fullScreen ? 'min-h-[100dvh]' : 'h-[60vh]',
        className
      )}
    >
      <div className="flex flex-col items-center gap-2 text-muted">
        <div className="sesh-kickflip w-[220px] max-w-[70vw]" aria-hidden="true" />
        <span className="text-sm dark:text-accent">{label}</span>
      </div>
    </div>
  );
}
