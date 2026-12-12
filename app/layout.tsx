import './style.css'
import '@fontsource-variable/inter'
import '@fontsource/noto-sans-kannada'
import '@fontsource/noto-sans-devanagari'
import 'maplibre-gl/dist/maplibre-gl.css'
export const metadata = {
  title: 'CivicLens | HighwayWatch',
  description:
    'Explore and report public infrastructure concerns across Karnataka.',
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
