import { useState } from 'react'
import { AI, Lang, speak } from '../lib/ui'
import { Pick } from './Elements'
import guides from '../guides/services.json'
export default function Services({
  ai,
  lang,
  busy,
  showOffices,
}: {
  ai: AI
  lang: Lang
  busy: boolean
  showOffices: () => void
}) {
  const [index, set] = useState(0),
    [text, ask] = useState(''),
    [file, attach] = useState<File>(),
    [answer, write] = useState(''),
    [profile, update] = useState('General'),
    [consent, allow] = useState(false)
  const [title, url, who, docs, steps] = guides[index]
  return (
    <>
      <p className="sub">
        SAMPLE guides · Check eligibility and current requirements with the
        official provider. Never upload identity details.
      </p>
      <Pick
        name="Find a service"
        list={['General', 'Student', 'Farmer', 'Vehicle owner', 'Grievance']}
        value={profile}
        change={(s) => {
          update(s)
          set(
            [0, 3, 4, 7, 6][
              [
                'General',
                'Student',
                'Farmer',
                'Vehicle owner',
                'Grievance',
              ].indexOf(s)
            ],
          )
          write('')
        }}
      />
      <Pick
        name="Service directory"
        list={guides.map((x) => x[0])}
        value={title}
        change={(s) => {
          set(guides.findIndex((x) => x[0] === s))
          write('')
        }}
      />
      <div className="card stack" key={title}>
        <h3>{who}</h3>
        <small>Suggested checklist</small>
        {docs.split(', ').map((x) => (
          <label key={x} className="row">
            <input type="checkbox" />
            {x}
          </label>
        ))}
        <p>{steps}</p>
        <a href={url} target="_blank" rel="noreferrer">
          {title} · official portal ↗
        </a>
      </div>
      <button className="card" onClick={showOffices}>
        Show sample service centres
      </button>
      <h3>Explain a form or rejection</h3>
      <textarea
        placeholder="Which fields or next steps are unclear?"
        value={text}
        onChange={(e) => ask(e.target.value)}
      />
      <input
        type="file"
        aria-label="Redacted form"
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => attach(e.target.files?.[0])}
      />
      <label className="row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => allow(e.target.checked)}
        />
        Send this question and redacted attachment to Gemini
      </label>
      <button
        className="primary"
        disabled={busy || !consent}
        onClick={async () => {
          const a = await ai('service', text, {
            guide: String(index),
            ...(file ? { file } : {}),
          })
          write(
            a
              ? 'AI observations · ' +
                  [
                    a.summary,
                    ...(a.actions || []).map((v, i) => i + 1 + '. ' + v),
                    a.uncertainty,
                  ]
                    .filter(Boolean)
                    .join('\n\n')
              : 'AI unavailable, using sample data. ' + steps,
          )
        }}
      >
        Explain in {lang.toUpperCase()}
      </button>
      {answer && (
        <div className="card stack">
          <pre className="whitespace-pre-wrap">{answer}</pre>
          <a href={url}>{title} · verify details ↗</a>
          <button onClick={() => speak(answer, lang)}>Listen</button>
        </div>
      )}
    </>
  )
}
