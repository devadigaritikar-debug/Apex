import { loadEnvConfig } from '@next/env'
loadEnvConfig(process.cwd())
import('../lib/store').then(async (m) =>
  console.log((await m.all()).length, 'complaints'),
)
