import { session, guard, redact } from '../../../lib/session'
import { read, save, directory } from '../../../lib/store'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { z } from 'zod'
export async function GET(req: Request) {
  try {
    const { id, role } = await session()
    const q = new URL(req.url).searchParams
    const { data: r } = await read(q.get('id')!)
    const m = r.media.find((x) => x.hash === q.get('hash'))
    if (!m || (id !== r.owner && role === 'citizen')) throw Error()
    return new Response(
      new Uint8Array(await readFile(directory + '/' + m.hash)),
      {
        headers: {
          'Content-Type': m.type,
          'Cache-Control': 'private,no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy':
            "default-src 'none'; media-src 'self'; img-src 'self'",
        },
      },
    )
  } catch {
    return new Response(null, { status: 403 })
  }
}
export async function POST(req: Request) {
  try {
    const { id, role } = await session()
    guard(req, 'upload' + id, 10)
    const f = await req.formData(),
      file = f.get('file'),
      kind = z
        .enum(['Before', 'After', 'Additional', 'Fleet', 'Drone'])
        .parse(f.get('kind'))
    const { data: r, version } = await read(String(f.get('id')))
    if (
      f.get('consent') !== 'true' ||
      (role === 'citizen' && (id !== r.owner || kind === 'After')) ||
      r.media.length >= 16 ||
      !(file instanceof File) ||
      !file.size ||
      file.size > 12000000 ||
      !/^(image\/(jpeg|png|webp)|video\/(mp4|webm)|audio\/(webm|mpeg|ogg|mp4|wav))$/.test(
        file.type,
      )
    )
      throw Error()
    const data = Buffer.from(await file.arrayBuffer()),
      hash = createHash('sha256').update(data).digest('hex')
    const sig = data.subarray(0, 12).toString('hex')
    if (
      file.type.startsWith('image/') &&
      !/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(sig)
    )
      throw Error()
    if (file.type.startsWith('video/') && !/^(1a45dfa3|.{8}66747970)/.test(sig))
      throw Error()
    if (r.media.some((x) => x.hash === hash)) throw Error()
    await writeFile(directory + '/' + hash, data)
    const time = Date.now(),
      by = role + '-' + id.slice(0, 8)
    r.media.push({
      time,
      by,
      hash,
      kind,
      type: file.type,
      caption: redact(String(f.get('caption') || '').slice(0, 200)),
    })
    r.events.push({ time, by: role, note: kind + ' evidence received' })
    if (!(await save(r, version))) throw Error()
    return Response.json({ ok: true })
  } catch {
    return new Response(null, { status: 400 })
  }
}
