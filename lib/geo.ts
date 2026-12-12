import { corridor, sh } from './town'
import { Incident, centers, distance } from './model'
export type Point = [number, number]
export const point = (r: Incident): Point => [r.lng, r.lat]
export const move = (p: Point, x: number, y: number): Point => [
  p[0] + x,
  p[1] + y,
]
export const segments = (r: Incident): Point[] => {
  if (r.area === 'Moodbidri') {
    for (const line of [corridor, sh]) {
      const i = line.findIndex(([lng, lat]) => r.lng === lng && r.lat === lat)
      if (i > 0 && i < line.length - 1)
        return line.slice(Math.max(i - 1, 0), i + 2)
    }
  }
  const heading = ((r.id.charCodeAt(r.id.length - 1) % 6) * Math.PI) / 6
  const along = (angle: number, length: number) =>
    move(point(r), length * Math.cos(angle), length * Math.sin(angle))
  return [along(heading, -0.00088), point(r), along(heading + 0.19, 0.00085)]
}
export const facilities = centers.map((p) => move(p, 0.002, 0.002))
export const sensors = centers.map((p) => move(p, -0.002, -0.001))
export function paths(a: Point, b: Point): Point[][] {
  const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return [
    [a, mid, b],
    [a, move(mid, 0.006, -0.005), b],
  ]
}
export function impact(path: Point[], rows: Incident[]) {
  let km = 0
  const hits = new Set<string>()
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      dx = path[i][0] - x,
      dy = path[i][1] - y
    km += Math.hypot(dx * 108.5, dy * 111)
    for (const r of rows) {
      const t = Math.min(
        1,
        Math.max(
          0,
          ((r.lng - x) * dx + (r.lat - y) * dy) / (dx * dx + dy * dy || 1),
        ),
      )
      if (
        distance(r, { lng: x + t * dx, lat: y + t * dy }) < 160 &&
        !['Verified', 'Rejected'].includes(r.status)
      )
        hits.add(r.id)
    }
  }
  return {
    km: km.toFixed(1),
    eta: Math.ceil(km * 2 + hits.size),
    hits: [...hits],
  }
}
