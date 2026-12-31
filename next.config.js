/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self contained server bundle for the Docker image.
  output: 'standalone',
  async redirects() {
    return [
      // The news page was removed. Old links land on the home page.
      { source: '/blog/:path*', destination: '/', permanent: true },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.prince-owusu.online' }],
        destination: 'https://prince-owusu.online/:path*',
        permanent: true,
      },
    ]
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'localhost' },
      { protocol: 'https', hostname: '127.0.0.1' },
    ],
  },
  serverExternalPackages: ['@keystatic/core', '@keystatic/next'],
  experimental: {
    optimizePackageImports: [
      'framer-motion',
      'react-icons',
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
    ],
  },
}

module.exports = nextConfig
