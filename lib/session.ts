import { cookies } from 'next/headers'
import { createHmac, randomUUID } from 'node:crypto'
import { roles } from './roles'
const state = globalThis as typeof globalThis & { civicSessionSecret?: string }
const secret =
  process.env.SESSION_SECRET || (state.civicSessionSecret ??= randomUUID())
export const demo =
  process.env.DEMO_MODE === 'true' ||
  (!process.env.DEMO_MODE && process.env.NODE_ENV === 'development')
function sign(s: string) {
  return createHmac('sha256', secret).update(s).digest('hex')
}
export async function session(create = false) {
  const jar = await cookies()
  const [id, role, sig] = jar.get('civic')?.value.split('.') || []
  if (sig && sign(id + '.' + role) === sig && roles.includes(role))
    return { id, role }
  if (!create) throw Error()
  return login(randomUUID(), 'citizen')
}
export async function login(id: string, role: string) {
  const data = id + '.' + role
  ;(await cookies()).set('civic', data + '.' + sign(data), {
    httpOnly: true,
    sameSite: 'strict',
    secure: !demo && process.env.NODE_ENV === 'production',
    maxAge: 86400,
  })
  return { id, role }
}
const limits = new Map<string, number[]>()
export function guard(req: Request, id: string, max = 40) {
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== req.headers.get('host')) throw Error()
  const now = Date.now(),
    hits = (limits.get(id) || []).filter((t) => now - t < 60000)
  if (
    hits.length >= max ||
    Number(req.headers.get('content-length')) > 13000000
  )
    throw Error()
  limits.set(id, [...hits, now])
}
export function redact(s: string) {
  return s.replace(/\S+@\S+|\+?\d[\d ().-]{7,}\d|https?:\/\/\S+/gi, '[private]')
}
