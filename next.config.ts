import type { NextConfig } from 'next';

// This app sends nothing anywhere except your requests to the Morse API.
// That includes Next.js's own anonymous build telemetry, which is off here.
process.env.NEXT_TELEMETRY_DISABLED = '1';

const nextConfig: NextConfig = {
  // The Docker image builds with NEXT_OUTPUT=standalone (a self-contained
  // server.js). Vercel and `npm start` keep the default output.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
