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
};

export default nextConfig;
