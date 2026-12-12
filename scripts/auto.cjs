const { spawnSync, execFileSync } = require('node:child_process')
const path = require('node:path')
const sh =
  process.platform === 'win32'
    ? path.resolve(
        execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(),
        '../../../usr/bin/sh.exe',
      )
    : 'sh'
process.exit(
  spawnSync(sh, ['scripts/autocommit.sh', ...process.argv.slice(2)], {
    stdio: 'inherit',
  }).status ?? 1,
)
