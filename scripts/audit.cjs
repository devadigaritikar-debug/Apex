const fs = require('node:fs'),
  git = (...args) =>
    require('node:child_process').execFileSync('git', args, {
      maxBuffer: 100e6,
    })
const keys = ['.env.local', 'api keys.txt'].flatMap((f) =>
  fs.existsSync(f)
    ? fs
        .readFileSync(f, 'utf8')
        .split(/[\s=]+/)
        .filter((x) => x.length > 20)
    : [],
)
function check(buf) {
  if (keys.some((v) => buf.includes(v))) throw Error('Secret match blocked')
}
const history = git('log', '--all', '--format=', '--name-only').toString()
if (
  history
    .split('\n')
    .some(
      (n) =>
        n !== '.env.example' && /(^|\/)\.env|key.*\.txt$|^uploads\//i.test(n),
    )
)
  throw Error('Forbidden file in history')
check(git('log', '--all', '-p', '--binary','--no-textconv'))
for (const name of fs.readdirSync('.next/static', { recursive: true }))
  if (/\.(js|css|map)$/.test(name))
    check(fs.readFileSync('.next/static/' + name))
console.log('History paths, patches and client assets passed local secret scan')
