import AppChrome from '@/components/AppChrome';
import AutoJoinMount from '@/components/AutoJoinMount';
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
        {children}
      </AppChrome>
    </SearchProvider>
  );
}
