import SpotLine from '@/components/line/SpotLine';
import { cn } from '@/lib/utils';

/** A whole page with one message: not found, broken, offline. */
export default function MessagePage({
  title,
  body,
  obstacles,
  inApp = false,
  children,
}: {
  title: string;
  body: string;
  obstacles: string[];
  /** Inside the app frame, which already brings the header and height. */
  inApp?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('flex flex-col', inApp ? 'min-h-[60vh]' : 'min-h-[100dvh] overflow-x-clip')}>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16">
        {!inApp && (
          <a href="/" aria-label="Sesh home" className="type-poster mb-8 inline-flex min-h-[44px] items-center self-start text-[22px]">
            sesh<span className="text-[color:var(--accent)]">.</span>
          </a>
        )}
        <h1 className="type-poster text-balance text-[clamp(2.5rem,10vw,5.5rem)] leading-[0.95]">
          {title}
        </h1>
        <p className="mt-4 max-w-prose text-lg text-muted">{body}</p>
        <div className="mt-7 flex flex-wrap gap-2">{children}</div>
      </div>
      <SpotLine obstacles={obstacles} draw />
    </div>
  );
}
