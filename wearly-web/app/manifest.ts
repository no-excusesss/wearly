import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wearly — Your personal wardrobe',
    short_name: 'Wearly',
    description: 'Style what you own. Plan what comes next.',
    start_url: '/studio',
    display: 'standalone',
    background_color: '#f6f8fb',
    theme_color: '#182235',
    icons: [
      {
        src: '/brand/wearly-icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/wearly-icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/wearly-mark.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
