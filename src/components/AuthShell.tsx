import MarketingNav from '@/components/MarketingNav';
import SpotLine from '@/components/line/SpotLine';
import { cn } from '@/lib/utils';

const GROUND = ['Ledge', 'Bank', 'Rail', 'Gap', 'Stairs', 'Manual pad', 'Ramp'];

/** Shared frame for logging in, signing up and the pages around them. */
export default function AuthShell({
  title,
  intro,
  children,
  wide = false,
}: {
  title?: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip">
      <MarketingNav />
      <main className="flex flex-1 items-center justify-center px-5 pb-12 pt-14 sm:pt-16">
        <div className={cn('w-full', wide ? 'max-w-lg' : 'max-w-[400px]')}>
          {title && (
            <h1 className="type-poster text-balance text-[clamp(2rem,8vw,2.75rem)] leading-[1.02]">
              {title}
            </h1>
          )}
          {intro && <p className="mt-3 text-base text-muted">{intro}</p>}
          {children && <div className="mt-8">{children}</div>}
        </div>
      </main>
      {/* The ground the page stands on. Nothing rolls: this isn't a live spot. */}
      <div aria-hidden="true" className="w-full overflow-hidden">
        <SpotLine
          obstacles={GROUND}
          draw
          className="ml-[-75%] w-[250%] sm:ml-0 sm:w-full"
        />
      </div>
    </div>
  );
}

/** A message at the top of a form. */
export function FormNotice({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-[16px] bg-secondary px-4 py-3 text-[15px] font-medium">
      {children}
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-sm text-muted">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
