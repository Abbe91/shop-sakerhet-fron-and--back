/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Required for Next 13.5 server actions (checkout, quote, admin mutations).
    serverActions: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      // Supabase Storage (drawings, media library, product imagery via signed/public URLs).
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/**' },
    ],
  },
};

module.exports = nextConfig;
