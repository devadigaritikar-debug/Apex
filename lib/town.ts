// Simplified road centerlines from OpenFreeMap / OpenStreetMap contributors (ODbL).
export type Coord = [number, number]
export const town: Coord = [74.99645, 13.06912]
export const corridor: Coord[] = [
  [74.99308, 13.06716],
  [74.99328, 13.06734],
  [74.99391, 13.06756],
  [74.99452, 13.06777],
  [74.99462, 13.06781],
  [74.99479, 13.06797],
  [74.99496, 13.06835],
  [74.99521, 13.06867],
  [74.99635, 13.06955],
  [74.99687, 13.06998],
  [74.99711, 13.07015],
  [74.99773, 13.07043],
  [74.99828, 13.07054],
  [74.9988, 13.07055],
  [74.99931, 13.07045],
  [74.99948, 13.07049],
  [74.99962, 13.07079],
  [74.99978, 13.07178],
  [74.99979, 13.07293],
  [74.99936, 13.07408],
]
export const sh: Coord[] = [
  [75.00137, 13.06589],
  [75.00083, 13.06623],
  [75.00022, 13.06667],
  [74.9999, 13.06699],
  [74.9995, 13.06763],
  [74.99919, 13.06832],
  [74.99911, 13.06872],
  [74.99917, 13.06916],
  [74.99938, 13.07014],
  [74.99948, 13.07049],
]
export const stops = [
  corridor[2],
  corridor[4],
  corridor[7],
  corridor[8],
  corridor[11],
  corridor[14],
  corridor[17],
  sh[3],
  sh[6],
]
export const lanes = [
  { name: 'Bus stand', path: corridor.slice(0, 9), speed: 18 },
  { name: 'Solapur–Mangaluru Road', path: corridor.slice(8), speed: 34 },
  { name: 'SH 70', path: sh, speed: 26 },
]
export function flow(at: number) {
  return lanes.map((lane, i) => ({
    ...lane,
    speed: lane.speed + Math.round(5 * Math.sin(Math.floor(at / 15000) + i)),
  }))
}
// Procedural demo blocks flank the two corridors where building outlines are sparse.
export function blocks() {
  const features: GeoJSON.Feature<GeoJSON.Polygon>[] = []
  let seed = 23
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const path of [corridor, sh])
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1],
        dx = path[i][0] - x,
        dy = path[i][1] - y,
        len = Math.hypot(dx, dy),
        u = dx / len,
        v = dy / len
      const count = Math.floor(len / 0.00022)
      for (let k = 0; k < count; k++)
        for (const side of [-1, 1])
          for (let row = 0; row < 3; row++) {
            const courtyard = rand() < 0.24
            const d = ((k + 0.5) * len) / count,
              offset = (0.00029 + row * 0.00029) * side
            const corner = (a: number, b: number) => [
              x + u * (d + a) - v * (offset + b),
              y + v * (d + a) + u * (offset + b),
            ]
            const w = 0.000075 + rand() * 0.000025,
              h = 0.00007 + rand() * 0.000045
            if (courtyard) {
              const tree = (size: number) =>
                Array.from({ length: 9 }, (_, n) =>
                  corner(
                    Math.sin(((n % 8) * Math.PI) / 4) * size,
                    Math.cos(((n % 8) * Math.PI) / 4) * size,
                  ),
                )
              for (const [size, height, base] of [
                [0.000014, 3, 0],
                [0.000066, 7, 3],
                [0.000046, 9, 7],
              ])
                features.push({
                  type: 'Feature',
                  properties: { height, base },
                  geometry: { type: 'Polygon', coordinates: [tree(size)] },
                })
              continue
            }
            const height = 6 + Math.floor(rand() * 5) * 4
            const footprint = (scale: number) => [
              corner(-w * scale, -h * scale),
              corner(w * scale, -h * scale),
              corner(w * scale, h * scale),
              corner(-w * scale, h * scale),
              corner(-w * scale, -h * scale),
            ]
            features.push({
              type: 'Feature',
              properties: { height: height + 1, base: height },
              geometry: { type: 'Polygon', coordinates: [footprint(0.76)] },
            })
            features.push({
              type: 'Feature',
              properties: { height, base: 0 },
              geometry: {
                type: 'Polygon',
                coordinates: [
                  [
                    corner(-w, -h),
                    corner(w, -h),
                    corner(w, h),
                    corner(-w, h),
                    corner(-w, -h),
                  ],
                ],
              },
            })
          }
    }
  return { type: 'FeatureCollection' as const, features }
}
