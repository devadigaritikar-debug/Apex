import { useEffect, useRef, useState } from 'react'
import { Mic, Volume2, X, MessageCircle } from 'lucide-react'
import { areas, centers } from '../lib/model'
import { Row, AI, Lang, Notify, speak, dictate } from '../lib/ui'
import { Point, impact, paths } from '../lib/geo'
import { corridor } from '../lib/town'
import { voiceFile } from '../lib/voice'
export default function Assistant({
  rows,
  lang,
  ai,
  busy,
  go,
  choose,
  show,
  notify,
  toggleTraffic,
}: {
  rows: Row[]
  lang: Lang
  ai: AI
  busy: boolean
  go: Notify
  choose: Notify
  show: (p: Point[]) => void
  notify: Notify
  toggleTraffic: () => void
}) {
  const [open, set] = useState(false),
    [q, input] = useState(''),
    [reply, answer] = useState(''),
    [recording, record] = useState(false),
    [routes, options] = useState<Point[][]>([]),
    [area, city] = useState('Moodbidri')
  const rec = useRef<MediaRecorder | null>(null)
  function stop() {
    const r = rec.current
    if (r) {
      r.onstop = null
      if (r.state === 'recording') r.stop()
      r.stream.getTracks().forEach((t) => t.stop())
      rec.current = null
    }
  }
  useEffect(() => () => stop(), [])
  function close() {
    stop()
    record(false)
    set(false)
    window.speechSynthesis?.cancel()
  }
  function ask(text: string) {
    input(text)
    const s = text
      .toLowerCase()
      .replace(/moodabidri|mudbidri|ಮೂಡುಬಿದಿರೆ/gu, 'moodbidri')
      .replace('bangalore', 'bengaluru')
      .replace('mysore', 'mysuru')
    const names = areas
      .filter((a) => s.includes(a.toLowerCase()))
      .sort((a, b) => s.indexOf(a.toLowerCase()) - s.indexOf(b.toLowerCase()))
    const start =
        names.length > 1 ? names[0] : s.includes('local') ? 'Moodbidri' : area,
      end = names.at(-1) || area
    const route =
      /route|smooth|alternative|reach|destination|detour|मार्ग|रास्ता|ದಾರಿ|ಮಾರ್ಗ/.test(
        s,
      ) || names.length > 1
    city(end)
    const data = rows.filter(
      (x) =>
        x.area === end &&
        !x.hidden &&
        !['Verified', 'Rejected'].includes(x.status),
    )
    let msg =
      end +
      ' has ' +
      data.length +
      ' open reports, including ' +
      data.filter((x) => x.priority === 'Urgent').length +
      ' urgent. ' +
      data
        .slice(0, 2)
        .map((x) => x.category + ' near ' + x.place + '.')
        .join(' ')
    let list: Point[][] = []
    if (route) {
      if (start !== end)
        list = paths(centers[areas.indexOf(start)], centers[areas.indexOf(end)])
      else if (end === 'Moodbidri')
        list = [corridor, [corridor[0], [74.993, 13.073], corridor.at(-1)!]]
      if (list.length) {
        const counts = list.map((p) => impact(p, rows).hits.length)
        msg +=
          ' ' +
          (start === end
            ? 'Bus stand approach to north junction'
            : start + ' to ' + end) +
          '. Direct has ' +
          counts[0] +
          ' nearby reports. Alternative has ' +
          counts[1] +
          '. ' +
          (counts[0] === counts[1]
            ? 'No clear difference.'
            : (counts[0] < counts[1] ? 'Direct' : 'Alternative') +
              ' has fewer reports.') +
          ' Sample paths only. Smoothness unknown. Not certified safe.'
      } else msg += ' Please name two supported towns.'
    }
    if (
      !names.length &&
      !/road|condition|issue|report|traffic|ರಸ್ತೆ|सड़क/.test(s) &&
      !route
    )
      msg = 'Ask about roads in ' + areas.join(', ') + '.'
    if (/traffic/.test(s))
      msg =
        'The traffic map shows simulated speeds on three Moodbidri stretches. No live readings are available.'
    options(list)
    answer(msg)
    speak('Demo data. ' + msg, 'en')
  }
  async function listen() {
    if (recording) {
      rec.current?.stop()
      return
    }
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = (rec.current = new MediaRecorder(stream)),
        parts: Blob[] = []
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = async () => {
        record(false)
        r.stream.getTracks().forEach((t) => t.stop())
        try {
          const file = await voiceFile(new Blob(parts, { type: r.mimeType }))
          const out = await ai('transcribe', '', { file })
          if (out?.summary) ask(out.summary)
          else notify('Try dictation or type your question.')
        } catch {
          notify('No clear recording. Try again.')
        }
      }
      r.start()
      record(true)
      setTimeout(() => {
        if (r.state === 'recording') r.stop()
      }, 20000)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      notify('Allow microphone access or use the sample questions.')
    }
  }
  return open ? (
    <section className="assistant glass stack" aria-label="Road assistant">
      <div className="split">
        <h2>Ask CivicLens</h2>
        <button onClick={close} title="Close assistant">
          <X />
        </button>
      </div>
      <small>
        Sample data · Answers use recorded reports. Voice clips go to Gemini.
      </small>
      <div className="badges">
        {[
          'How are roads in Moodbidri?',
          'Moodbidri to Mysuru route?',
          'Local detour in Moodbidri',
        ].map((x) => (
          <button
            key={x}
            className="chip"
            onClick={() => {
              if (x.startsWith('Local'))
                ask('Local alternative route in Moodbidri')
              else ask(x)
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
      >
        <input
          aria-label="Road question"
          value={q}
          onChange={(e) => input(e.target.value)}
          placeholder="Ask about roads…"
        />
        <button className="primary">Ask</button>
      </form>
      <div className="row">
        <button disabled={busy} className="card" onClick={listen}>
          <Mic size={17} />
          {recording ? 'Stop & ask' : 'Talk'}
        </button>
        <button onClick={() => dictate(lang, ask, notify)}>Dictate</button>
      </div>
      {reply && (
        <div className="card" aria-live="polite">
          {reply}
          <button onClick={() => speak(reply, 'en')} title="Read answer">
            <Volume2 size={17} />
          </button>
        </div>
      )}
      {routes.map((p, i) => (
        <button
          className="chosen"
          key={i}
          onClick={() => {
            close()
            show(p)
          }}
        >
          View {i ? 'alternative' : 'direct'} scenario
        </button>
      ))}
      <details>
        <summary>Hackathon demo · no key needed</summary>
        <div className="stack">
          <button
            onClick={() => {
              close()
              go('report')
            }}
          >
            1 · Sample complaint
          </button>
          <button
            onClick={() => {
              close()
              toggleTraffic()
            }}
          >
            2 · Traffic and map
          </button>
          <button
            onClick={() => {
              close()
              choose('CL-M104')
            }}
          >
            3 · Repair comparison
          </button>
          <button
            onClick={() => {
              close()
              go('desk')
            }}
          >
            4 · Authority simulator
          </button>
          <button
            onClick={() => {
              close()
              go('services')
            }}
          >
            5 · Service guides
          </button>
        </div>
      </details>
    </section>
  ) : (
    <button className="assistant-launch primary" onClick={() => set(true)}>
      <MessageCircle size={19} />
      Ask CivicLens
    </button>
  )
}
