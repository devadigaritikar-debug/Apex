import { useState } from 'react'
import { Row } from '../lib/ui'
export function Compare({
  r,
  staff,
  busy,
  run,
}: {
  r: Row
  staff: boolean
  busy: boolean
  run: () => void
}) {
  const [split, set] = useState(50)
  const pair = ['Before', 'After'].map((k) =>
    r.media.findLast((m) => m.kind === k && m.type.startsWith('image/')),
  )
  const ready = pair.every(Boolean)
  const demo = r.sample && !ready && !pair.some(Boolean)
  if (!staff && !demo && !ready) return null
  return (
    <section className="card stack">
      <h3>Repair comparison</h3>
      {!ready && staff && (
        <p>
          Use Add private evidence to upload{' '}
          {['Before', 'After'].filter((_, i) => !pair[i]).join(' and ')} photos.
          Choose the matching source for each.
        </p>
      )}
      {(demo || ready) && (
        <>
          <small>
            {demo
              ? 'SIMULATION · Illustrations only. No verification.'
              : 'Latest photos · check angle and location before comparing.'}
          </small>
          <div className="comparison">
            {['Before', 'After'].map((k, i) => (
              <img
                key={k}
                alt={k}
                style={i ? { clipPath: 'inset(0 0 0 ' + split + '%)' } : {}}
                src={
                  demo
                    ? '/' + k + '.svg'
                    : '/api/media?id=' + r.id + '&hash=' + pair[i]?.hash
                }
              />
            ))}
            <i style={{ left: split + '%' }} />
          </div>
          <div className="split">
            <b>Before</b>
            <input
              type="range"
              aria-label="Compare repair photos"
              min="0"
              max="100"
              value={split}
              onChange={(e) => set(+e.target.value)}
            />
            <b>After</b>
          </div>
        </>
      )}
      {ready && staff && (
        <button disabled={busy} className="primary" onClick={run}>
          Compare photos with Gemini
        </button>
      )}
    </section>
  )
}
