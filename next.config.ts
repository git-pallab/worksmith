import type { NextConfig } from 'next'
import path from 'node:path'

const { SUPABASE_URL, DEMO_MODE } = process.env

const config: NextConfig = {
  // WordPress URLs end in a slash; keeping them avoids redirects and lost rankings.
  trailingSlash: true,
  turbopack: { root: path.resolve(__dirname) },
  // Pictures uploaded in the blog editor.
  images: { remotePatterns: SUPABASE_URL ? [new URL('/storage/v1/object/public/content/**', SUPABASE_URL)] : [] },
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
  // WordPress addresses that have no page here.
  redirects: async () => [
    ...['/category/:path*', '/author/:path*', '/tag/:path*', '/feed'].map(source => ({ source, destination: '/blog/', permanent: true })),
    { source: '/sample-page', destination: '/', permanent: true },
  ],
  // The demo must not appear in Google next to the real site. Set at build time, like the rest of this file.
  headers: async () => (DEMO_MODE === 'true' ? [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }] : []),
}
export default config
