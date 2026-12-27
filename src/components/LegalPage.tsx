import Link from 'next/link';
import MarketingNav from '@/components/MarketingNav';
import { CONTACT_EMAIL, EFFECTIVE_DATE } from '@/content/legal-meta';
import CookieSettingsButton from '@/components/consent/CookieSettingsButton';

export function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 font-display text-lg font-semibold">{children}</h2>;
}

export function UL({ children }: { children: React.ReactNode }) {
  return <ul className="ml-5 flex list-disc flex-col gap-1.5">{children}</ul>;
}

export function Mail() {
  return (
    <a href={'mailto:' + CONTACT_EMAIL} className="text-accent hover:underline">
      {CONTACT_EMAIL}
    </a>
  );
}

/** Shared frame for the Terms and Privacy pages. */
export default function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <MarketingNav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted">Effective {EFFECTIVE_DATE}</p>
        <p className="mt-6 text-sm leading-[170%]">{intro}</p>
        <div className="flex flex-col gap-3 text-sm leading-[170%]">{children}</div>
        <p className="mt-12 border-t pt-6 text-sm text-muted">
          <Link href="/terms" className="text-accent hover:underline">
            Terms of Use
          </Link>
          {' · '}
          <Link href="/privacy" className="text-accent hover:underline">
            Privacy Policy
          </Link>
          {' · '}
          <Link href="/" className="text-accent hover:underline">
            Home
          </Link>
          {' · '}
          <CookieSettingsButton className="text-accent hover:underline" />
        </p>
      </main>
    </div>
  );
}
