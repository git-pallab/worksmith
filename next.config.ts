import type { NextConfig } from 'next'
import path from 'node:path'

const config: NextConfig = {
  // WordPress URLs end in a slash; keeping them avoids redirects and lost rankings.
  trailingSlash: true,
  turbopack: { root: path.resolve(__dirname) },
}
export default config
