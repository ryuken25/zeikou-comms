/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  experimental: { optimizePackageImports: [] },
  async headers() {
    return [
      {
        source: '/:file(avatar-192.webp|avatar-512.webp|avatar-512.jpg)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
    ];
  },
};
export default nextConfig;
