import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'HostelBites — Your Campus. Your Cravings.',
    short_name: 'HostelBites',
    description: 'Multi-vendor hostel food marketplace for late-night campus cravings.',
    start_url: '/',
    display: 'standalone',
    background_color: '#101113',
    theme_color: '#D5FF45',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}

