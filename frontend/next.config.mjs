import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) }, // this folder is the project root (silences the "multiple lockfiles" warning)
  images: { formats: ['image/webp'], minimumCacheTTL: 604800, qualities: [70, 75] }, // /public pictures are resized and sent as webp
  async headers() {
    return [
      // product and logo pictures rarely change: let the browser keep them for a week (faster repeat visits)
      { source: '/products/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] },
      { source: '/:file(mark.png|mark-sm.png|icon.png)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] },
    ];
  },
};
