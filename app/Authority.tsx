import { useState, ReactNode } from 'react'
import { AI, Row, Notify, Send } from '../lib/ui'
import { roles } from '../lib/roles'
import { color, categories, areas } from '../lib/model'
import { Item, Pick } from './Elements'
export default function Authority({
  role,
  send,
  demo,
  visible,
  choose,
  ai,
  search,
  filters,
  busy,
}: {
  role: string
  send: Send
  demo: boolean
  visible: Row[]
  choose: Notify
  ai: AI
  search: ReactNode
  filters: ReactNode
  busy: boolean
}) {
  const [as, set] = useState(role),
    [pin, auth] = useState(''),
    [brief, write] = useState(''),
    [days, limit] = useState(14),
    [only, flag] = useState(false)
  const overdue = (x: Row) =>
    !['Verified', 'Rejected'].includes(x.status) &&
    (x.due ? Date.parse(x.due) + 86400000 : x.time + days * 86400000) <
      Date.now()
  const verified = visible.filter((x) => color(x) === 2)
  return (
    <>
      <div className="card stack">
        <div className="split">
          <h3>
            {demo ? 'Sample role simulator' : 'Access'} · {role}
          </h3>
        </div>
        <Pick name="Role" value={as} list={roles} change={set} />
        {!demo && (
          <input
            aria-label="Staff PIN"
            type="password"
            value={pin}
            onChange={(e) => auth(e.target.value)}
          />
        )}
        <button
          className="primary"
          onClick={async () => {
            await send({ action: 'login', role: as, pin })
            auth('')
          }}
        >
          Switch role
        </button>
      </div>
      {role !== 'citizen' && (
        <>
          {search}
          {filters}
          <div className="grid2">
            {[
              [
                'Open',
                visible.filter(
                  (x) => !['Rejected', 'Verified'].includes(x.status),
                ).length,
              ],
              ['Verified', verified.length],
              ['Overdue', visible.filter(overdue).length],
              ['Urgent', visible.filter((x) => color(x) === 0).length],
              [
                'Reopened',
                visible.filter((x) => x.status === 'Reopened').length,
              ],
              ['Support actions', visible.reduce((n, x) => n + x.support, 0)],
            ].map(([k, v]) => (
              <div key={k} className="card">
                <small>{k}</small>
                <h2>{v}</h2>
              </div>
            ))}
          </div>
          <details className="card">
            <summary>
              Analytics ·{' '}
              {verified.length
                ? Math.round(
                    verified.reduce(
                      (n, x) =>
                        n +
                        (x.events.find((e) => e.note.startsWith('Verified'))
                          ?.time || x.time) -
                        x.time,
                      0,
                    ) /
                      verified.length /
                      86400000,
                  )
                : '—'}{' '}
              days to verify
            </summary>
            {[...areas, ...categories].map((k) => {
              const n = visible.filter(
                (x) => x.category === k || x.area === k,
              ).length
              return (
                <div key={k} className="split my-2">
                  {k}
                  <progress max={visible.length || 1} value={n} />
                  {n}
                </div>
              )
            })}
          </details>
          <button
            className="card"
            disabled={busy}
            onClick={async () =>
              write(
                (await ai('brief', ''))?.summary ||
                  'AI unavailable, using sample data. Review overdue and urgent records.',
              )
            }
          >
            Gemini daily briefing · sends aggregate counts
          </button>
          {brief && <div className="card">AI · {brief}</div>}
          <button onClick={() => window.print()}>
            Print analytics / save PDF
          </button>
          <label>
            Escalate undated work after {days} days
            <input
              type="range"
              value={days}
              min="1"
              max="60"
              onChange={(e) => limit(+e.target.value)}
            />
          </label>
          <button className={only ? 'chosen' : ''} onClick={() => flag(!only)}>
            Overdue only
          </button>
          {visible
            .filter((x) => !only || overdue(x))
            .sort((a, b) => Number(overdue(b)) - Number(overdue(a)))
            .map((x) => (
              <div key={x.id}>
                <div className="badges">
                  <span className="tag">{x.id}</span>
                  {overdue(x) && <b>Overdue</b>}
                  {color(x) === 0 && <b>Urgent</b>}
                  {x.hidden && <b>Hidden</b>}
                  {x.events.some((e) => e.note.startsWith('Report abuse')) && (
                    <b>Flagged</b>
                  )}
                </div>
                <Item r={x} choose={choose} />
              </div>
            ))}
        </>
      )}
    </>
  )
}
