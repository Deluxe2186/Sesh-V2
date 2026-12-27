/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  // Never answer a page request with an empty "304 Not Modified". Netlify's
  // cache can pass a returning visitor's If-None-Match on to Next, store the
  // empty 304, and serve it to everyone: Safari then shows a page such as
  // /spot/national-stadium as a zero KB document. Without ETags, Next always
  // sends the full page.
  generateEtags: false,
  // Next ships packages as they come, and these use syntax (?. and ??) that
  // Safari before 13.1 and Chrome before 80 cannot read, so the app never
  // started there. Listed here, they are converted along with our own code.
  transpilePackages: [
    '@supabase/ssr',
    '@supabase/supabase-js',
    '@supabase/auth-js',
    '@supabase/functions-js',
    '@supabase/phoenix',
    '@supabase/postgrest-js',
    '@supabase/realtime-js',
    '@supabase/storage-js',
    'cookie',
    'iceberg-js',
    'lucide-react',
    'tailwind-merge',
    '@radix-ui/primitive',
    '@radix-ui/react-context',
    '@radix-ui/react-dialog',
    '@radix-ui/react-dismissable-layer',
    '@radix-ui/react-focus-guards',
    '@radix-ui/react-focus-scope',
    '@radix-ui/react-id',
    '@radix-ui/react-label',
    '@radix-ui/react-menu',
    '@radix-ui/react-dropdown-menu',
    '@radix-ui/react-alert-dialog',
    '@radix-ui/react-popper',
    '@radix-ui/react-portal',
    '@radix-ui/react-presence',
    '@radix-ui/react-select',
    '@radix-ui/react-slot',
    '@radix-ui/react-use-callback-ref',
    '@radix-ui/react-use-escape-keydown',
    '@radix-ui/react-use-layout-effect',
    '@radix-ui/react-accordion',
    '@radix-ui/react-checkbox',
    '@radix-ui/react-context-menu',
    '@radix-ui/react-hover-card',
    '@radix-ui/react-menubar',
    '@radix-ui/react-navigation-menu',
    '@radix-ui/react-popover',
    '@radix-ui/react-progress',
    '@radix-ui/react-radio-group',
    '@radix-ui/react-scroll-area',
    '@radix-ui/react-slider',
    '@radix-ui/react-toast',
    '@radix-ui/react-tooltip',
    'date-fns',
    'zod',
  ],
};

export default nextConfig;
