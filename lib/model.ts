export const categories = [
  'Pothole',
  'Crack',
  'Debris',
  'Waterlogging',
  'Damaged sign',
  'Garbage',
  'Water leak',
  'Incomplete public works',
]
export const stages = [
  'Submitted',
  'Under review',
  'Assigned',
  'In progress',
  'Pending verification',
  'Verified',
  'Reopened',
  'Information requested',
  'Rejected',
]
export const colors = ['#ff596a', '#ffad42', '#34dfaa', '#93a4bf']
export const areas = ['Mysuru', 'Bengaluru', 'Mandya', 'Nanjangud', 'Tumakuru']
export const centers: [number, number][] = [
  [76.652, 12.308],
  [77.593, 12.974],
  [76.895, 12.525],
  [76.68, 12.12],
  [77.1, 13.34],
]
export const roads = ['NH-275', 'NH-48', 'NH-766', 'Municipal', 'SH']
export const departments = [
  'City Corporation',
  'Highways Division',
  'State PWD',
  'Drainage Board',
]
export type FileRef = {
  hash: string
  type: string
  kind: string
  by: string
  time: number
  caption: string
}
export type Incident = {
  id: string
  category: string
  area: string
  road: string
  place: string
  lng: number
  lat: number
  time: number
  status: string
  priority: string
  support: number
  description: string
  original: string
  ai: string
  department: string
  owner: string
  sample: boolean
  events: { time: number; by: string; note: string }[]
  media: FileRef[]
  supporters: string[]
  followers: string[]
  due?: string
  contractor?: string
  related?: string
  hidden?: boolean
  inspection?: string
}
export function color(r: Incident) {
  return r.status === 'Verified'
    ? 2
    : r.status === 'Rejected' || r.priority === 'Unassessed'
      ? 3
      : r.priority === 'Urgent'
        ? 0
        : 1
}
export function distance(
  a: Pick<Incident, 'lat' | 'lng'>,
  b: Pick<Incident, 'lat' | 'lng'>,
) {
  return Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 108500)
}
export function seed(): Incident[] {
  let n = 42
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 360 }, (_, i) => {
    const city = i < 156 ? 0 : i < 240 ? 1 : (i % 3) + 2,
      area = areas[city],
      center = centers[city],
      radius = i < 16 ? 0.019 : 0.15
    const lng = center[0] + (rand() - 0.5) * radius,
      lat = center[1] + (rand() - 0.5) * radius
    const road =
      roads[
        [[0, 2, 3, 4], [0, 1, 3, 4], [0], [2], [1]][city][
          i % [4, 4, 1, 1, 1][city]
        ]
      ]
    const category = categories[Math.floor(rand() * 8)],
      step = Math.floor(rand() * 7),
      time = Date.now() - Math.floor(rand() * 60 + 4) * 86400000
    const place =
      city === 0
        ? [
            'Palace Road',
            'Devaraja Market',
            'Sayyaji Rao Road',
            'Ashoka Road',
            'Albert Victor Road',
            'Irwin Road',
          ][i % 6]
        : area + ' Junction'
    const description = [
      'Deep depression in the left lane near the junction.',
      'Long fracture across the carriageway.',
      'Loose construction material on the shoulder.',
      'Standing water near the crossing.',
      'Direction board tilted towards traffic.',
      'Waste obstructing the pavement.',
      'Water flowing across the service lane.',
      'Excavation left open beside the footpath.',
    ][categories.indexOf(category)]
    return {
      id: 'CL-' + (2401 + i),
      area,
      road,
      category,
      place,
      lng,
      lat,
      time,
      status: stages[step],
      priority: rand() < 0.3 ? 'Urgent' : 'Routine',
      department: departments[road === 'Municipal' ? 0 : road === 'SH' ? 2 : 1],
      support: Math.floor(rand() * 65),
      supporters: [],
      followers: [],
      sample: true,
      owner: 'sample',
      description,
      original: description,
      ai: '',
      media: [],
      contractor: step >= 2 ? ['Cauvery Works', 'Metro Roads'][i % 2] : '',
      due: new Date(time + 30 * 86400000).toISOString().slice(0, 10),
      events: stages
        .slice(0, step + 1)
        .map((note, j) => ({
          note,
          by: j === 5 ? 'verifier' : j ? 'officer' : 'citizen',
          time: time + j * 36000000,
        })),
    }
  })
}
