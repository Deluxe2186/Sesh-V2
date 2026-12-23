import type { Metadata } from 'next';
import MessagePage from '@/components/MessagePage';

export const metadata: Metadata = {
  title: 'Offline',
  description: 'You are offline. Sesh will be back when your connection is.',
};

// Static page, cached by the service worker so it shows without a connection.
export default function OfflinePage() {
  return (
    <MessagePage
      title="No signal"
      body="You are offline right now. Check your data or Wi-Fi, then try again. Spots you opened before may still load."
      obstacles={['Flatground', 'Manual pad', 'Flatground']}
    >
      {/* A plain link: it has to make a real page load to find the network again. */}
      <a
        href="/explore"
        className="inline-flex min-h-[48px] items-center rounded-full bg-foreground px-8 text-base font-semibold text-background"
      >
        Try again
      </a>
    </MessagePage>
  );
}
