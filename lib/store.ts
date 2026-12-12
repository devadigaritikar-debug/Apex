import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'
import { seed, Incident } from './model'
const pg =
  process.env.CIVIC_TEST_RUN !== '1' && process.env.DATABASE_URL
    ? new PrismaClient()
    : null
export const directory =
  process.env.CIVIC_TEST_RUN === '1' ? '.local/test-' + process.pid : 'uploads'
mkdirSync(directory, { recursive: true })
const db = pg ? null : new DatabaseSync(directory + '/civic.sqlite')
db?.exec(
  'CREATE TABLE IF NOT EXISTS complaints(id TEXT PRIMARY KEY,data TEXT,version INTEGER DEFAULT 0)',
)
export async function populate() {
  if (pg) {
    if (!(await pg.complaint.findUnique({ where: { id: 'CL-M101' } })))
      await pg.complaint.createMany({
        data: seed().map((data) => ({ id: data.id, data })),
        skipDuplicates: true,
      })
  } else if (
    !db!.prepare("SELECT id FROM complaints WHERE id='CL-M101'").get()
  ) {
    db!.exec('BEGIN')
    try {
      const put = db!.prepare(
        'INSERT OR IGNORE INTO complaints(id,data) VALUES(?,?)',
      )
      for (const row of seed()) put.run(row.id, JSON.stringify(row))
      db!.exec('COMMIT')
    } catch (e) {
      db!.exec('ROLLBACK')
      throw e
    }
  }
}
export async function insert(data: Incident) {
  if (pg) await pg.complaint.create({ data: { id: data.id, data } })
  else
    db!
      .prepare('INSERT INTO complaints(id,data) VALUES(?,?)')
      .run(data.id, JSON.stringify(data))
}
export async function all(): Promise<Incident[]> {
  await populate()
  return pg
    ? (await pg.complaint.findMany()).map((row) => row.data as Incident)
    : db!
        .prepare('SELECT data FROM complaints')
        .all()
        .map((row) => JSON.parse(String(row.data)))
}
export async function read(id: string) {
  const row = pg
    ? await pg.complaint.findUnique({ where: { id } })
    : db!.prepare('SELECT * FROM complaints WHERE id=?').get(id)
  if (!row) throw Error()
  return {
    data: (typeof row.data === 'string'
      ? JSON.parse(row.data)
      : row.data) as Incident,
    version: Number(row.version),
  }
}
export async function save(data: Incident, version: number) {
  if (pg)
    return (
      await pg.complaint.updateMany({
        where: { id: data.id, version },
        data: { data, version: { increment: 1 } },
      })
    ).count
  return db!
    .prepare(
      'UPDATE complaints SET data=?,version=version+1 WHERE id=? AND version=?',
    )
    .run(JSON.stringify(data), data.id, version).changes
}
