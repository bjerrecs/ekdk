import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['pdfjs-dist'],
  // pdf.js imports its worker through a computed path that file tracing cannot follow.
  // Without the worker in the standalone output no approach chart can be read.
  outputFileTracingIncludes: { '/api/approaches/ils': ['node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
export default config;
