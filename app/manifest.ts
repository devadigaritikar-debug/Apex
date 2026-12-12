export default function manifest() {
  return {
    name: 'CivicLens • HighwayWatch',
    short_name: 'CivicLens',
    start_url: '/',
    display: 'standalone' as const,
    background_color: '#081427',
    theme_color: '#081427',
    icons: [{ src: '/mark.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
