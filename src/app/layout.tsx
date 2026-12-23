import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import { AuthProvider } from '@/components/AuthProvider';
import InstallBanner from '@/components/InstallBanner';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import SplashScreen from '@/components/SplashScreen';
import PushSync from '@/components/push/PushSync';
import { SeshToaster } from '@/components/SeshToaster';
import { SettingsProvider } from '@/lib/settings';
import { SessionProvider } from '@/lib/sessions';
import './globals.css';

// One variable file covers everything: normal width for text, expanded width
// for headings and numbers (see --font-width-display in globals.css). Loading
// one family instead of two also keeps the first visit light on mobile data.
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  display: 'swap',
  variable: '--font-archivo',
});
const TITLE = 'Sesh | Live skate spots in Lagos';
const DESCRIPTION =
  'Find live skate spots across Lagos. See which plazas, stairs and rails have crews skating right now.';

export const metadata: Metadata = {
  // Without this, the share image resolves against localhost:3000, so a link
  // pasted into a group chat previews with a broken thumbnail.
  metadataBase: new URL('https://seshng.netlify.app'),
  title: { default: TITLE, template: '%s | Sesh' },
  description: DESCRIPTION,
  applicationName: 'Sesh',
  manifest: '/manifest.webmanifest',
  // viewport-fit=cover lets the app draw under the iPhone notch and home bar
  viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
  themeColor: '#FF5A1F',
  appleWebApp: {
    capable: true,
    title: 'Sesh',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'Sesh',
    type: 'website',
    url: '/',
    images: [{ url: '/icons/icon-512.png', width: 512, height: 512 }],
  },
  twitter: {
    card: 'summary',
    title: TITLE,
    description: DESCRIPTION,
  },
};

const themeScript = `
(function() {
  try {
    var raw = localStorage.getItem('sesh-settings');
    var settings = raw ? JSON.parse(raw) : { theme: 'auto', themeAutoRules: { night: { start: '18:00', end: '06:00' } } };
    var mode = settings.theme || 'auto';
    var theme = mode;
    if (mode === 'auto') {
      var h = new Date().getHours();
      var nightStart = 18;
      var nightEnd = 6;
      if (settings.themeAutoRules && settings.themeAutoRules.night) {
        nightStart = parseInt(settings.themeAutoRules.night.start.split(':')[0], 10);
        nightEnd = parseInt(settings.themeAutoRules.night.end.split(':')[0], 10);
      }
      // Night spans midnight, so check if hour >= nightStart OR hour < nightEnd
      theme = (h >= nightStart || h < nightEnd) ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
  // Show the full-screen loader (SplashScreen) for one loop before the page
  // on a refresh, and when the app is opened from the home screen. Set here,
  // before the first paint, so it never flickers.
  try {
    var nav = performance.getEntriesByType('navigation')[0];
    var reload = nav && nav.type === 'reload';
    // Installed app: the first page load of this launch only, not every page
    // the app loads afterwards.
    var app = window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    var launch = false;
    if (app) {
      try {
        launch = !sessionStorage.getItem('sesh-launched');
        sessionStorage.setItem('sesh-launched', '1');
      } catch (e) {}
    }
    if (reload || launch) document.documentElement.setAttribute('data-splash', '');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Origin only: the preconnect target is the host, not the API path.
  const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
    : null;

  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={archivo.variable}>
      <head>
        {/* Open the connections the first screen needs before it asks for
            them. On a Lagos mobile connection the DNS and TLS handshake to
            Supabase and the tile servers costs more than the data does. */}
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
        {['a', 'b', 'c'].map((sub) => (
          <link
            key={sub}
            rel="preconnect"
            href={`https://${sub}.tile.openstreetmap.org`}
            crossOrigin=""
          />
        ))}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <SplashScreen />
        <AuthProvider>
          <SettingsProvider>
            <SessionProvider>
              {children}
              <SeshToaster />
              <InstallBanner />
              <ServiceWorkerRegister />
              <PushSync />
            </SessionProvider>
          </SettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}