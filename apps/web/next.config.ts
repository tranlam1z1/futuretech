import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Next reads .env files from apps/web only. Take just this key from the root .env:
// loading the whole file would also set NODE_ENV during `next build`.
const rootEnv = existsSync('../../.env') ? parseEnv(readFileSync('../../.env', 'utf8')) : {};
const api = process.env.API_INTERNAL_URL ?? rootEnv.API_INTERNAL_URL ?? 'http://localhost:3001';

const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@futuretech/ui'],
  // One origin for web and API (ADR-003). Nginx takes this over in production.
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/api/:path*` }],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        // Script and connect sources are not restricted yet: Next's inline scripts need nonces.
        {
          key: 'Content-Security-Policy',
          value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
        },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
};

export default config;
