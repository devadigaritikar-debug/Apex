import { Incident } from './model'
export type Row = Incident & {
  mine: boolean
  following: boolean
  supported: boolean
}
export type Send = (body: Record<string, unknown>) => Promise<string>
export type AI = (
  task: string,
  text: string,
  fields?: Record<string, string | File>,
) => Promise<{
  summary: string
  issues?: { category: string; reason: string; priority: string }[]
  uncertainty?: string
  actions?: string[]
  missing?: string[]
  transcript?: string
} | null>
export type Notify = (s: string) => void
export const layers = [
  'Incidents',
  'Places',
  'Service roads',
  'Road status',
  '3D columns',
  'Heatmap',
  'Hex density',
  'Recurring',
  'Inspections',
  'Work zones',
  'Facilities',
  'Traffic',
  'Hazards',
  'IoT',
  'Terrain',
]
export const messages = {
  en: {
    home: 'Home',
    map: 'Map',
    list: 'Reports',
    services: 'Services',
    desk: 'Authority',
    report: 'Report an issue',
    all: 'All reports',
    urgent: 'Urgent',
    verified: 'Verified',
    open: 'Open',
    search: 'Search roads, areas or ID',
    near: 'Recent reports',
    filters: 'Filters',
    route: 'Routes',
    layers: 'Layers',
    submit: 'Confirm and submit',
    description: 'Describe the issue',
    review: 'Review report',
    status: 'Status',
    alerts: 'Notifications',
    settings: 'Settings',
    sample: 'Sample',
    voice: 'Listen',
    support: 'Support',
    follow: 'Follow',
    timeline: 'History',
  },
  kn: {
    home: 'ಮುಖಪುಟ',
    map: 'ನಕ್ಷೆ',
    list: 'ವರದಿಗಳು',
    services: 'ಸೇವೆಗಳು',
    desk: 'ಅಧಿಕಾರಿ',
    report: 'ಸಮಸ್ಯೆ ವರದಿ',
    all: 'ಎಲ್ಲಾ ವರದಿಗಳು',
    urgent: 'ತುರ್ತು',
    verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
    open: 'ಬಾಕಿ',
    search: 'ರಸ್ತೆ ಅಥವಾ ಸಂಖ್ಯೆ ಹುಡುಕಿ',
    near: 'ಇತ್ತೀಚಿನ ವರದಿಗಳು',
    filters: 'ಶೋಧಕ',
    route: 'ಮಾರ್ಗ',
    layers: 'ಪದರಗಳು',
    submit: 'ಖಚಿತಪಡಿಸಿ ಸಲ್ಲಿಸಿ',
    description: 'ಸಮಸ್ಯೆ ವಿವರಿಸಿ',
    review: 'ವರದಿ ಪರಿಶೀಲಿಸಿ',
    status: 'ಸ್ಥಿತಿ',
    alerts: 'ಸೂಚನೆಗಳು',
    settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    sample: 'ಮಾದರಿ',
    voice: 'ಕೇಳಿ',
    support: 'ಬೆಂಬಲ',
    follow: 'ಅನುಸರಿಸಿ',
    timeline: 'ಇತಿಹಾಸ',
  },
  hi: {
    home: 'होम',
    map: 'नक्शा',
    list: 'रिपोर्ट',
    services: 'सेवाएँ',
    desk: 'अधिकारी',
    report: 'समस्या बताएँ',
    all: 'सभी रिपोर्ट',
    urgent: 'तत्काल',
    verified: 'सत्यापित',
    open: 'खुली',
    search: 'सड़क, क्षेत्र या आईडी खोजें',
    near: 'हाल की रिपोर्ट',
    filters: 'फ़िल्टर',
    route: 'मार्ग',
    layers: 'परतें',
    submit: 'पुष्टि करके भेजें',
    description: 'समस्या का विवरण',
    review: 'रिपोर्ट जाँचें',
    status: 'स्थिति',
    alerts: 'सूचनाएँ',
    settings: 'सेटिंग',
    sample: 'नमूना',
    voice: 'सुनें',
    support: 'समर्थन',
    follow: 'फ़ॉलो करें',
    timeline: 'इतिहास',
  },
}
export type Lang = keyof typeof messages
export const date = (time: number) =>
  new Date(time).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
export async function upload(
  id: string,
  file: File,
  kind: string,
  caption: string,
) {
  const f = new FormData()
  for (const [k, v] of Object.entries({
    id,
    file,
    kind,
    caption,
    consent: 'true',
  }))
    f.set(k, v)
  return (await fetch('/api/media', { method: 'POST', body: f })).ok
}
export function speak(text: string, lang: Lang) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const s = new SpeechSynthesisUtterance(text)
  s.lang = lang + '-IN'
  speechSynthesis.speak(s)
}
export function dictate(lang: Lang, onText: Notify, notify: Notify) {
  const w = window as unknown as Record<
    string,
    new () => {
      lang: string
      start: () => void
      onresult: (e: { results: { transcript: string }[][] }) => void
      onerror: (e: { error: string }) => void
    }
  >
  const Speech = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Speech)
    return notify('Speech input unavailable. Attach a voice recording instead.')
  const rec = new Speech()
  rec.lang = lang + '-IN'
  rec.onresult = (e) => onText(e.results[0][0].transcript)
  rec.onerror = (e) =>
    notify(
      e.error === 'not-allowed'
        ? 'Allow microphone access to dictate.'
        : 'Dictation unavailable. Use the voice recorder or attach audio.',
    )
  try {
    rec.start()
    notify('Listening…')
  } catch {
    notify('Cannot start dictation. Try the voice recorder.')
  }
}
