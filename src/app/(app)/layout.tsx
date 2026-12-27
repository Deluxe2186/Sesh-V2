import AppChrome from '@/components/AppChrome';
import AutoJoinMount from '@/components/AutoJoinMount';
import NearbyNudge from '@/components/NearbyNudge';
import { SearchProvider } from '@/lib/search';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SearchProvider>
      <AppChrome>
        <AutoJoinMount />
        <NearbyNudge />
        {children}
      </AppChrome>
    </SearchProvider>
  );
}
