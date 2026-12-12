import { seed, color } from '../../../lib/model'
import { segments } from '../../../lib/geo'
export function GET() {
  return Response.json(
    {
      type: 'FeatureCollection',
      features: seed().map((r) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: segments(r) },
        properties: {
          sample: true,
          road: r.road,
          id: r.id,
          state: ['urgent', 'pending', 'verified', 'unassessed'][color(r)],
        },
      })),
    },
    { headers: { 'Content-Type': 'application/geo+json' } },
  )
}
