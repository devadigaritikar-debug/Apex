import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const port = 33000 + Math.floor(Math.random() * 9000)
const base = 'http://127.0.0.1:' + port + '/api/'
const server = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'start',
    '-H',
    '127.0.0.1',
    '-p',
    String(port),
  ],
  {
    env: {
      ...process.env,
      DEMO_MODE: 'true',
      CIVIC_TEST_RUN: '1',
      DATABASE_URL: '',
      GEMINI_API_KEY: '',
    },
    stdio: 'inherit',
  },
)
async function client() {
  let cookie = ''
  return async (body, path = 'civic', status = 200) => {
    const resp = await fetch(base + path, {
      headers: { cookie },
      ...(body
        ? {
            method: 'POST',
            body: body instanceof FormData ? body : JSON.stringify(body),
          }
        : {}),
    })
    assert.equal(resp.status, status, path + ' ' + (body?.action || 'read'))
    cookie = resp.headers.get('set-cookie')?.split(';')[0] || cookie
    if (resp.headers.get('content-type')?.includes('json')) return resp.json()
  }
}
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + 'health/ai')).ok) break
    } catch {}
    await sleep(150)
  }
  const a = await client(),
    b = await client(),
    c = await client()
  assert.deepEqual(await a(null, 'health/ai'), { configured: false })
  const rows = (await a()).rows
  assert.equal(rows.length, 369)
  assert.equal(rows.filter((r) => r.area === 'Moodbidri').length, 9)
  await b()
  await c()
  const draft = {
    action: 'submit',
    original: 'demo',
    description: 'Call 9876543210',
    category: 'Crack',
    road: 'Unspecified',
    place: 'Junction',
    area: 'Moodbidri',
    ai: '',
    lat: 13.06814,
    lng: 74.99569,
  }
  await a(draft, 'civic', 400)
  const { id } = await a({ ...draft, consent: true })
  const record = async (who) => (await who()).rows.find((x) => x.id === id)
  assert.equal((await record(b)).area, 'Moodbidri')
  assert.equal((await record(b)).lat, draft.lat)
  assert.equal((await record(b)).lng, draft.lng)
  assert.equal((await record(b)).original, '')
  assert.equal((await record(b)).description, 'Call [private]')
  const review = (status) => ({
    action: 'review',
    id,
    status,
    priority: 'Routine',
    department: 'State PWD',
    note: 'Field inspection',
  })
  await a(review('Under review'), 'civic', 400)
  await b({ action: 'login', role: 'officer' })
  await b(review('Verified'), 'civic', 400)
  for (const status of [
    'Under review',
    'Assigned',
    'In progress',
    'Pending verification',
  ])
    await b(review(status))
  await b({ action: 'login', role: 'verifier' })
  await b(review('Verified'), 'civic', 400)
  const media = new FormData()
  for (const [key, v] of Object.entries({
    id,
    kind: 'After',
    consent: 'true',
    caption: 'sample',
  }))
    media.set(key, v)
  media.set(
    'file',
    new Blob(
      [
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
          'base64',
        ),
      ],
      { type: 'image/png' },
    ),
    'proof.png',
  )
  await b(media, 'media')
  const hash = (await record(b)).media[0].hash
  assert.equal(hash.length, 64)
  await c(null, 'media?id=' + id + '&hash=' + hash, 403)
  await b(review('Verified'), 'civic', 400)
  await c({ action: 'login', role: 'verifier' })
  await c(review('Verified'))
  assert.equal((await record(a)).status, 'Verified')
  await a({ action: 'support', id })
  assert.equal((await record(a)).support, 1)
  const f = new FormData()
  f.set('text', 'test')
  f.set('lang', 'en')
  f.set('consent', 'true')
  assert.equal((await a(f, 'ai/report')).fallback, true)
  console.log(
    'PASS seed, consent, redaction, access, lifecycle, independent proof, support, AI fallback',
  )
} finally {
  server.kill()
}
