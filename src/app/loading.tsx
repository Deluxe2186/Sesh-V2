import SeshLoader from '@/components/SeshLoader';

// Shown straight away on a first visit while the server is still putting the
// page together, and while any page outside the app (login, sign-up, the
// landing page) loads, so there is no blank screen.
export default function RootLoading() {
  return <SeshLoader fullScreen />;
}
