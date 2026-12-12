import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Row, Send, Notify, AI, upload, Lang } from '../lib/ui'
import { departments, distance, stages, color, colors } from '../lib/model'
import {
  routeSuggestion,
  transitions,
  similarity,
  localized,
} from '../lib/workflow'
import { Compare } from './Compare'
import { Pick } from './Elements'
export default function Detail({
  r,
  rows,
  send,
  role,
  choose,
  refresh,
  notify,
  ai,
  busy,
  lang,
}: {
  r: Row
  rows: Row[]
  send: Send
  role: string
  choose: Notify
  refresh: () => Promise<void>
  notify: Notify
  ai: AI
  busy: boolean
  lang: Lang
}) {
  const t = useTranslations()
  const [note, write] = useState(''),
    [action, setAction] = useState('Observation'),
    [kind, setKind] = useState(
      r.media.some((m) => m.kind === 'Before') && role !== 'citizen'
        ? 'After'
        : 'Before',
    ),
    [file, attach] = useState<File>(),
    [caption, describe] = useState(''),
    [answer, result] = useState(''),
    [form, set] = useState({
      status: r.status,
      priority: r.priority,
      department: r.department,
      due: r.due || '',
      contractor: r.contractor || '',
      related: r.related || '',
      inspection: r.inspection || '',
    })
  const staff = role !== 'citizen',
    manager = ['admin', 'officer'].includes(role)
  const nearby = rows.filter((x) => x.id !== r.id && distance(x, r) < 500)
  const duplicates = nearby.filter(
    (x) =>
      x.category === r.category && Math.abs(x.time - r.time) < 30 * 86400000,
  )
  const submit = async (a: string) => {
    if (await send({ ...form, action: a, id: r.id, note })) {
      write('')
      notify('Saved')
    }
  }
  const ask = async (task: string) => {
    const out = await ai(task, '', { id: r.id })
    result(
      out
        ? [out.summary, ...(out.actions || []), out.uncertainty]
            .filter(Boolean)
            .join('\n\n')
        : 'AI unavailable, using sample data. Check recorded history.',
    )
  }
  return (
    <>
      <div className="badges">
        <span className="tag">{r.sample ? 'Sample' : 'Citizen report'}</span>
        <span style={{ color: colors[color(r)] }}>
          {localized(r.status, lang)}
        </span>{' '}
        · {r.priority}
      </div>
      <h1>{r.category}</h1>
      <Compare r={r} staff={staff} busy={busy} run={() => ask('compare')} />
      <p>
        {r.place} · {r.area} · {r.road}
      </p>
      <p>{r.description}</p>
      <small>
        {r.department} · {r.due || 'No target date'} · {r.lat.toFixed(5)},{' '}
        {r.lng.toFixed(5)}
      </small>
      <div className="badges">
        <button
          className={r.supported ? 'chosen' : 'card'}
          onClick={() => submit('support')}
        >
          {t('support')} · {r.support}
        </button>
        <button
          className={r.following ? 'chosen' : 'card'}
          onClick={() => submit('follow')}
        >
          {t('follow')} {r.following ? '✓' : ''}
        </button>
        <button onClick={() => window.print()}>PDF</button>
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(location.href)
              .then(() => notify('Link copied'))
          }
        >
          Copy link
        </button>
      </div>
      <button disabled={busy} onClick={() => ask('translate')}>
        Translate record with Gemini · sends public history
      </button>
      {answer && <pre className="card whitespace-pre-wrap">AI · {answer}</pre>}
      {(staff || r.mine) && (
        <>
          <div className="grid2">
            <div className="card">
              <small>Original submission</small>
              <p>{r.original || 'Media only'}</p>
            </div>
            <div className="card">
              <small>Submitted AI draft · unverified</small>
              <pre className="whitespace-pre-wrap text-xs">
                {r.ai || 'No AI analysis'}
              </pre>
            </div>
          </div>
          <h3>Restricted evidence · {r.media.length}</h3>
          {r.media.map((m) => {
            const src = '/api/media?id=' + r.id + '&hash=' + m.hash
            return (
              <figure key={m.hash} className="card stack">
                <strong>
                  {m.kind} · {m.by}
                </strong>
                {m.type.startsWith('image') ? (
                  <img alt={m.caption} src={src} />
                ) : m.type.startsWith('audio') ? (
                  <audio controls src={src} />
                ) : (
                  <video controls src={src} />
                )}
                <figcaption>{m.caption}</figcaption>
                <small>
                  {new Date(m.time).toLocaleString()} · SHA-256 {m.hash}
                </small>
              </figure>
            )
          })}
          <details className="card">
            <summary>Add private evidence</summary>
            <div className="stack mt-3">
              <Pick
                name="Source"
                list={[
                  'Additional',
                  'Before',
                  ...(staff ? ['After', 'Fleet', 'Drone'] : []),
                ]}
                value={kind}
                change={setKind}
              />
              <input
                type="file"
                aria-label="Evidence"
                accept="image/*,video/*,audio/*"
                onChange={(e) => attach(e.target.files?.[0])}
              />
              <input
                placeholder="Caption, location and capture time"
                value={caption}
                onChange={(e) => describe(e.target.value)}
              />
              <button
                disabled={!file || !caption}
                onClick={async () => {
                  if (file && (await upload(r.id, file, kind, caption))) {
                    attach(undefined)
                    if (kind === 'Before' && staff) setKind('After')
                    result('')
                    await refresh()
                    notify('Evidence added')
                  } else
                    notify(
                      'Upload rejected. Check file format, size or duplicate.',
                    )
                }}
              >
                Consent and upload · max 12 MB
              </button>
            </div>
          </details>

        </>
      )}
      <details className="card">
        <summary>Road history · {nearby.length} within 500 m</summary>
        <p>
          {duplicates.length} similar recent issues ·{' '}
          {duplicates.length >= 2 ? 'Inspect for recurrence' : 'Monitor'} ·{' '}
          {r.inspection || 'No inspection date'}
        </p>
        {nearby.map((x) => (
          <button key={x.id} onClick={() => choose(x.id)}>
            {x.id} · {x.category} · {x.status}
          </button>
        ))}
      </details>
      {staff && (
        <div className="card stack">
          <h3>Human review · {role}</h3>
          <small>Jurisdiction suggestion · {routeSuggestion(r)}</small>
          {nearby
            .filter((x) => similarity(r, x) >= 55)
            .map((x) => (
              <button
                key={x.id}
                onClick={() => set({ ...form, related: x.id })}
              >
                Link possible duplicate · {x.id} · score {similarity(r, x)}/100
              </button>
            ))}
          <Pick
            name="Next status"
            value={form.status}
            list={[
              r.status,
              ...transitions[stages.indexOf(r.status)].map((i) => stages[i]),
            ]}
            change={(status) => set({ ...form, status })}
          />
          {manager && (
            <>
              <Pick
                name="Priority"
                list={['Unassessed', 'Urgent', 'Routine']}
                value={form.priority}
                change={(priority) => set({ ...form, priority })}
              />
              <Pick
                name="Department"
                value={form.department}
                list={['Unassigned', ...departments]}
                change={(department) => set({ ...form, department })}
              />
              <label>
                Contractor
                <input
                  value={form.contractor}
                  onChange={(e) => set({ ...form, contractor: e.target.value })}
                />
              </label>
              <label>
                Target
                <input
                  type="date"
                  value={form.due}
                  onChange={(e) => set({ ...form, due: e.target.value })}
                />
              </label>
              <label>
                Related complaint ID
                <input
                  value={form.related}
                  onChange={(e) => set({ ...form, related: e.target.value })}
                />
              </label>
            </>
          )}
          {(manager || role === 'inspector') && (
            <label>
              Inspection date
              <input
                type="date"
                value={form.inspection}
                onChange={(e) => set({ ...form, inspection: e.target.value })}
              />
            </label>
          )}
          <small>
            Verification requires pending status, independent after evidence and
            a reason. Follow the status sequence. Include reasons for rejection
            or reopening.
          </small>
          <textarea
            placeholder="Public inspection note or reason"
            value={note}
            onChange={(e) => write(e.target.value)}
          />
          <button className="primary" onClick={() => submit('review')}>
            Save review
          </button>
          {role === 'admin' && (
            <button onClick={() => submit('moderate')}>
              {r.hidden ? 'Restore' : 'Hide report'} with reason
            </button>
          )}
        </div>
      )}
      <h3>{t('timeline')}</h3>
      {r.events
        .slice()
        .reverse()
        .map((e, i) => (
          <div className="event" key={i}>
            <small>
              {e.by} · {new Date(e.time).toLocaleString()}
            </small>
            <p>{localized(e.note, lang)}</p>
          </div>
        ))}
      <Pick
        name="Community"
        value={action}
        list={['Observation', 'Feedback', 'Report abuse', 'Appeal']}
        change={setAction}
      />
      <textarea
        maxLength={180}
        value={note}
        placeholder="Public note · avoid personal information"
        onChange={(e) => write(e.target.value)}
      />
      <button
        className="primary"
        disabled={!note.trim()}
        onClick={() => submit(action)}
      >
        Publish note
      </button>
    </>
  )
}
