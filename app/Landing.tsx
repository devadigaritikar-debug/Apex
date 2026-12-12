import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Map,
  MapPin,
  Search,
  Landmark,
  Camera,
  LocateFixed,
  CheckCircle2,
  ClipboardList,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Row, Lang, Notify } from '../lib/ui'
import { Item } from './Elements'
const content = {
  en: [
    'Better streets,',
    'together.',
    'Share a photo or describe a local issue. We’ll help write your report and keep you updated.',
    'Explore map',
    'Track a report',
    'Enter report ID',
    'Local updates',
    'Find a service',
    'Get help with forms and schemes',
    'View all',
    'My reports',
  ],
  kn: [
    'ಉತ್ತಮ ರಸ್ತೆಗಳು,',
    'ಎಲ್ಲರೂ ಸೇರಿ.',
    'ಫೋಟೋ ಹಂಚಿಕೊಳ್ಳಿ ಅಥವಾ ಸಮಸ್ಯೆ ವಿವರಿಸಿ. ವರದಿ ಬರೆಯಲು ನಾವು ಸಹಾಯ ಮಾಡುತ್ತೇವೆ.',
    'ನಕ್ಷೆ ನೋಡಿ',
    'ವರದಿ ಹುಡುಕಿ',
    'ವರದಿ ಸಂಖ್ಯೆ',
    'ಸ್ಥಳೀಯ ಮಾಹಿತಿ',
    'ಸೇವೆ ಹುಡುಕಿ',
    'ಅರ್ಜಿಗಳು ಮತ್ತು ಯೋಜನೆಗಳು',
    'ಎಲ್ಲವನ್ನೂ ನೋಡಿ',
    'ನನ್ನ ವರದಿಗಳು',
  ],
  hi: [
    'बेहतर सड़कें,',
    'मिलकर बनाएँ।',
    'फ़ोटो डालें या समस्या बताएँ। हम रिपोर्ट तैयार करने में आपकी मदद करेंगे।',
    'नक्शा देखें',
    'रिपोर्ट खोजें',
    'रिपोर्ट नंबर',
    'स्थानीय अपडेट',
    'सेवा खोजें',
    'फ़ॉर्म और योजनाओं में मदद',
    'सभी देखें',
    'मेरी रिपोर्ट',
  ],
}
export default function Landing({
  rows,
  go,
  choose,
  track,
  lang,
}: {
  rows: Row[]
  go: Notify
  choose: Notify
  track: Notify
  lang: Lang
}) {
  const t = useTranslations(),
    c = content[lang]
  const [id, set] = useState(''),
    [mine, own] = useState(false)
  const nearby = rows.filter((x) => (mine ? x.mine : x.area === 'Moodbidri'))
  return (
    <div className="landing">
      <div className="landing-inner">
        <section className="hero">
          <img src="/moodbidri.svg" alt="" />
          <div className="intro">
            <div className="place">
              <MapPin size={16} />
              Moodbidri, Karnataka
            </div>
            <h1>
              {c[0]}
              <br />
              <em>{c[1]}</em>
            </h1>
            <p>{c[2]}</p>
            <div className="badges">
              <button className="primary" onClick={() => go('report')}>
                <Camera size={19} />
                {t('report')}
              </button>
              <button className="secondary" onClick={() => go('map')}>
                <Map size={18} />
                {c[3]}
              </button>
            </div>
          </div>
        </section>
        <button className="local-trip" onClick={() => go('explore')}>
          <MapPin size={19} />
          <span>
            <strong>Places & routes</strong>
            <small>Bus stand, landmarks and ambulance demo</small>
          </span>
          <ArrowRight size={18} />
        </button>
        <div className="quick">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              track(id.trim())
            }}
          >
            <h2>
              <ClipboardList size={21} />
              {c[4]}
            </h2>
            <div className="row">
              <input
                value={id}
                onChange={(e) => set(e.target.value)}
                placeholder={c[5] + ' · CL-M101'}
                aria-label={c[5]}
              />
              <button className="primary" aria-label={c[4]}>
                <Search size={19} />
              </button>
            </div>
          </form>
          <button className="service" onClick={() => go('services')}>
            <span>
              <Landmark size={25} />
            </span>
            <div>
              <h2>{c[7]}</h2>
              <p>{c[8]}</p>
            </div>
            <ArrowUpRight size={21} />
          </button>
        </div>
        <div className="split local-heading">
          <h2>{mine ? c[10] : c[6]}</h2>
          <div className="badges">
            <button className="chip" onClick={() => own(!mine)}>
              {mine ? <LocateFixed size={15} /> : <CheckCircle2 size={15} />}
              {mine ? c[6] : c[10]}
            </button>
            <button
              className="link"
              onClick={() => track(mine ? 'mine' : 'Moodbidri')}
            >
              {c[9]}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="recent">
          {nearby.slice(0, 3).map((r) => (
            <div key={r.id}>
              <small>
                {r.sample ? t('sample') + ' · ' : ''}
                {r.id}
              </small>
              <Item r={r} choose={choose} />
            </div>
          ))}
          {!nearby.length && (
            <button onClick={() => go('report')}>
              {t('report')} <ArrowRight size={16} />
            </button>
          )}
        </div>
        <footer>
          <button onClick={() => go('sources')}>Data & privacy</button>
          <button onClick={() => go('desk')}>{t('desk')}</button>
        </footer>
      </div>
    </div>
  )
}
