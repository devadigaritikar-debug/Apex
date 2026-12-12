const git = (...args) =>
  require('node:child_process').execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64e6,
  })
const fail = () => {
  console.error('Potential secret detected. Commit blocked.')
  process.exit(1)
}
const names = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
  .split('\0')
  .filter(Boolean)
for (const name of names) {
  if (
    /(^|\/)\.env($|\.)|\.(pem|key)$|key.*\.txt$/i.test(name) &&
    name !== '.env.example'
  )
    fail()
  const body = git('show', ':' + name)
  const patterns = ['AI' + 'za', 'A' + 'Q\\.', 's' + 'k-', 'api' + '_' + 'key=']
  const clean = body.replace(/^GEMINI_API_KEY[=]\s*$/gm, '')
  if (
    new RegExp(
      patterns.slice(0, 2).join('|') +
        '|\\b' +
        patterns[2] +
        '[A-Za-z0-9_-]+',
      '',
    ).test(clean) ||
    new RegExp(patterns[3], 'i').test(clean)
  )
    fail()
  for (const file of ['.env.local', 'api keys.txt']) {
    const fs = require('node:fs')
    if (
      fs.existsSync(file) &&
      fs
        .readFileSync(file, 'utf8')
        .split(/[\s=]+/)
        .some((x) => x.length > 20 && clean.includes(x))
    )
      fail()
  }
}
