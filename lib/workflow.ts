import { Incident, departments, distance } from './model'
export const transitions = [
  [1, 7, 8],
  [2, 7, 8],
  [3, 1],
  [4, 2],
  [5, 3],
  [6],
  [1, 2],
  [1, 8],
  [1],
]
export const jurisdiction: Record<string, string> = {
  'NH-169': departments[1],
  'NH-275': departments[1],
  'NH-48': departments[1],
  'NH-766': departments[1],
  SH: departments[2],
  Municipal: departments[0],
  Drainage: departments[3],
}
export function routeSuggestion(r: Incident) {
  return r.category === 'Water leak' || r.category === 'Waterlogging'
    ? departments[3]
    : jurisdiction[r.road] || 'Manual review'
}
export function similarity(a: Incident, b: Incident) {
  const normalized = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/(depression|hole)/g, 'pothole')
        .replace(/(flooded|standing water)/g, 'waterlogging')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length > 3),
    )
  const x = normalized(a.description),
    y = normalized(b.description)
  const overlap =
    [...x].filter((w) => y.has(w)).length / (new Set([...x, ...y]).size || 1)
  return (
    (a.category === b.category ? 25 : 0) +
    (distance(a, b) < 250 ? 25 : 0) +
    (Math.abs(a.time - b.time) < 30 * 86400000 ? 10 : 0) +
    Math.round(overlap * 20) +
    (a.media.some((m) => b.media.some((n) => m.hash === n.hash)) ? 20 : 0)
  )
}
export function independent(r: Incident, id: string) {
  const proof = r.media
    .filter((m) => m.kind === 'After' && !m.type.startsWith('audio/'))
    .at(-1)
  return (
    r.owner !== id &&
    proof &&
    !proof.by.endsWith(id.slice(0, 8)) &&
    proof.time >
      (r.events.findLast((e) => e.note.startsWith('Reopened'))?.time || 0)
  )
}
export interface TrafficProvider {
  read: (time: number) => {
    sample: boolean
    at: number
    water: number
    stale: boolean
  }
}
export const simulated: TrafficProvider = {
  read(time) {
    return {
      sample: true,
      at: time,
      water: Math.round(8 + 6 * Math.sin(time / 10000)),
      stale: Date.now() - time > 60000,
    }
  },
}
export function localized(status: string, lang: string) {
  const i = [
    'Submitted',
    'Under review',
    'Assigned',
    'In progress',
    'Pending verification',
    'Verified',
    'Reopened',
    'Information requested',
    'Rejected',
  ].indexOf(status)
  return (
    (lang === 'kn'
      ? [
          'ಸಲ್ಲಿಸಲಾಗಿದೆ',
          'ಪರಿಶೀಲನೆಯಲ್ಲಿ',
          'ನಿಯೋಜಿಸಲಾಗಿದೆ',
          'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
          'ದೃಢೀಕರಣ ಬಾಕಿ',
          'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
          'ಮರುತೆರೆಯಲಾಗಿದೆ',
          'ಮಾಹಿತಿ ಬೇಕು',
          'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
        ]
      : lang === 'hi'
        ? [
            'दर्ज',
            'समीक्षाधीन',
            'सौंपा गया',
            'कार्य जारी',
            'सत्यापन लंबित',
            'सत्यापित',
            'पुनः खुला',
            'जानकारी माँगी गई',
            'अस्वीकृत',
          ]
        : [])[i] || status
  )
}
