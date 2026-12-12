import { transitions, independent } from '../../../lib/workflow'
import { session, login, guard, demo, redact } from '../../../lib/session'
import { all, read, save, insert } from '../../../lib/store'
import {
  areas,
  categories,
  departments,
  Incident,
  stages,
} from '../../../lib/model'
import { roles } from '../../../lib/roles'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
const json = Response.json
export async function GET() {
  const { id, role } = await session(true)
  const rows = (await all())
    .filter((x) => !x.hidden || role !== 'citizen' || x.owner === id)
    .map((x) => {
      const access = x.owner === id || role !== 'citizen'
      return {
        ...x,
        owner: undefined,
        supporters: undefined,
        followers: undefined,
        original: access ? x.original : '',
        ai: access ? x.ai : '',
        description: redact(x.description),
        place: redact(x.place),
        media: access ? x.media : [],
        events: x.events.map((e) => ({ ...e, note: redact(e.note) })),
        mine: x.owner === id,
        following: x.followers.includes(id),
        supported: x.supporters.includes(id),
      }
    })
  return json(
    { role, demo, rows: rows.sort((a, b) => b.time - a.time) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
const field = z.string().trim().max(180)
const draft = z.object({
  category: z.enum(categories),
  road: z.enum([
    'Unspecified',
    'NH-169',
    'NH-275',
    'NH-48',
    'NH-766',
    'Municipal',
    'SH',
    'Bridge',
    'Flyover',
    'Drainage',
  ]),
  area: z.enum(areas),
  place: field.min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  description: z.string().trim().min(4).max(2500),
  original: z.string().max(4000),
  ai: z.string().max(6000),
  consent: z.literal(true),
})
export async function POST(req: Request) {
  try {
    const { id, role } = await session()
    guard(req, id)
    const b = await req.json(),
      action = b.action
    if (action === 'login') {
      guard(req, 'login:' + id, 8)
      if (
        !roles.includes(b.role) ||
        (!demo &&
          b.role !== 'citizen' &&
          (!process.env.STAFF_PIN || process.env.STAFF_PIN !== b.pin))
      )
        throw Error()
      await login(id, b.role)
      return json({ ok: true })
    }
    const time = Date.now()
    if (action === 'submit') {
      const d = draft.parse(b)
      const row: Incident = {
        ...d,
        id: 'CL-' + randomUUID().slice(0, 8).toUpperCase(),
        time,
        owner: id,
        sample: demo,
        status: stages[0],
        support: 0,
        priority: 'Unassessed',
        department: 'Unassigned',
        events: [{ time, by: role, note: 'Submitted' }],
        media: [],
        followers: [id],
        supporters: [],
      }
      await insert(row)
      return json({ id: row.id })
    }
    const { data: r, version } = await read(field.parse(b.id))
    const note = field.parse(b.note || '')
    let log = ''
    if (action === 'support' || action === 'follow') {
      const list = action === 'support' ? r.supporters : r.followers
      const i = list.indexOf(id)
      if (i < 0) list.push(id)
      else list.splice(i, 1)
      if (action === 'support') r.support += i < 0 ? 1 : -1
    } else if (
      ['Observation', 'Feedback', 'Report abuse', 'Appeal'].includes(action) &&
      note
    ) {
      log = action + ' · ' + note
    } else if (action === 'moderate' && role === 'admin' && note) {
      r.hidden = !r.hidden
      log = (r.hidden ? 'Hidden' : 'Restored') + ' · ' + note
    } else if (action === 'review' && role !== 'citizen') {
      const next = z.enum(stages).parse(b.status),
        n = stages.indexOf(next)
      const manager = ['admin', 'officer'].includes(role)
      if (next !== r.status) {
        if (!transitions[stages.indexOf(r.status)].includes(n)) throw Error()
        if (n === 5) {
          if (
            !['admin', 'verifier', 'inspector'].includes(role) ||
            !note ||
            !independent(r, id)
          )
            throw Error()
        } else if (
          !manager &&
          !(role === 'contractor' && [3, 4].includes(n)) &&
          !(role === 'inspector' && [3, 6].includes(n))
        )
          throw Error()
        if ([6, 7, 8].includes(n) && !note) throw Error()
      }
      if (manager) {
        r.department = z
          .enum([...departments, 'Unassigned'])
          .parse(b.department)
        r.priority = z
          .enum(['Urgent', 'Routine', 'Unassessed'])
          .parse(b.priority)
        r.contractor = redact(field.parse(b.contractor || ''))
        r.due = z.union([z.iso.date(), z.literal('')]).parse(b.due || '')
        if (b.related) {
          if (b.related === r.id) throw Error()
          await read(field.parse(b.related))
          r.related = b.related
        }
        if (n === 2 && r.department === 'Unassigned') throw Error()
      }
      if (b.inspection && ['inspector', 'officer', 'admin'].includes(role))
        r.inspection = z.iso.date().parse(b.inspection)
      r.status = next
      log = [
        next,
        r.department,
        r.priority,
        r.contractor,
        r.due,
        r.inspection,
        r.related,
        note,
      ]
        .filter(Boolean)
        .join(' · ')
    } else throw Error()
    if (log) r.events.push({ by: role, time, note: log })
    if (!(await save(r, version)))
      return json({ error: 'Refresh and retry' }, { status: 409 })
    return json({ ok: true })
  } catch {
    return json(
      { error: 'Check permissions, evidence and required fields.' },
      { status: 400 },
    )
  }
}
