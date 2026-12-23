import Link from 'next/link';
import MessagePage from '@/components/MessagePage';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <MessagePage
      title="Nothing to skate here"
      body="This page doesn't exist, or the spot was taken off the map."
      obstacles={['Flatground', 'Gap', 'Gap', 'Flatground']}
    >
      <Button size="lg" asChild>
        <Link href="/explore">Back to the map</Link>
      </Button>
    </MessagePage>
  );
}
