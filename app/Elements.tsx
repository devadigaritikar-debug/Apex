import { useLocale } from 'next-intl'
import { localized } from '../lib/workflow'
import { Row, date } from '../lib/ui'
import { colors, color } from '../lib/model'
import {
  ChevronRight,
  Construction,
  Droplets,
  TriangleAlert,
  Trash2,
  TrafficCone,
  MapPin,
} from 'lucide-react'
export function Item({ r, choose }: { r: Row; choose: (id: string) => void }) {
  const lang = useLocale()
  const c = colors[color(r)],
    Icon = r.category.includes('Water')
      ? Droplets
      : r.category === 'Garbage'
        ? Trash2
        : r.category.includes('works')
          ? Construction
          : r.category === 'Debris'
            ? TrafficCone
            : TriangleAlert
  return (
    <button className="item" onClick={() => choose(r.id)}>
      <span style={{ color: c, background: c + '1c' }}>
        <Icon size={19} />
      </span>
      <div className="flex-1 min-w-0">
        <h3 className="truncate">{r.category}</h3>
        <small className="flex gap-1 items-center truncate">
          <MapPin size={12} />
          {r.place} · {r.road}
        </small>
      </div>
      <div className="text-right">
        <small style={{ color: c }}>{localized(r.status, lang)}</small>
        <br />
        <small>{date(r.time)}</small>
      </div>
      <ChevronRight size={14} />
    </button>
  )
}
export function Pick({
  name,
  value,
  list,
  change,
  any = false,
}: {
  name: string
  value: string
  list: string[]
  change: (v: string) => void
  any?: boolean
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {any && <option value="">All</option>}
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
