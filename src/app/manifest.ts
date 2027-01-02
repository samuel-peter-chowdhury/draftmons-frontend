import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Draftmons',
    short_name: 'Draftmons',
    description: 'Pokémon draft league management',
    start_url: '/home',
    display: 'browser',
    background_color: '#0A0A0F',
    theme_color: '#0A0A0F',
    icons: [
      { src: '/brand/draftmons-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/draftmons-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
