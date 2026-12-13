// Starts the backend (Fastify, :3001) and the frontend (Vite dev server) together.
// Usage: node scripts/dev.mjs      Ctrl+C stops both.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'
const npm = isWin ? 'npm.cmd' : 'npm'

const servers = [
  { name: 'backend ', dir: join(root, 'backend'), color: '\x1b[36m' },
  { name: 'frontend', dir: join(root, 'frontend'), color: '\x1b[35m' },
]

// Install dependencies on first run.
for (const { dir, name } of servers) {
  if (!existsSync(join(dir, 'node_modules'))) {
    console.log(`Installing ${name.trim()} dependencies...`)
    const r = spawnSync(isWin ? 'npm install' : npm, isWin ? [] : ['install'], { cwd: dir, stdio: 'inherit', shell: isWin })
    if (r.status !== 0) process.exit(r.status ?? 1)
  }
}

const children = []
let shuttingDown = false

function stopAll(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const c of children) {
    if (isWin) spawnSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { stdio: 'ignore' })
    else c.kill('SIGTERM')
  }
  process.exit(code)
}

for (const { name, dir, color } of servers) {
  const child = spawn(isWin ? 'npm run dev' : npm, isWin ? [] : ['run', 'dev'], { cwd: dir, shell: isWin, env: process.env })
  children.push(child)
  const prefix = `${color}[${name}]\x1b[0m `
  const pipe = (stream, out) => {
    let buf = ''
    stream.on('data', (d) => {
      buf += d
      const lines = buf.split(/\r?\n/)
      buf = lines.pop()
      for (const l of lines) out.write(prefix + l + '\n')
    })
  }
  pipe(child.stdout, process.stdout)
  pipe(child.stderr, process.stderr)
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`${prefix}exited with code ${code}; stopping the other server`)
      stopAll(code ?? 1)
    }
  })
}

process.on('SIGINT', () => stopAll(0))
process.on('SIGTERM', () => stopAll(0))

console.log('Backend: http://localhost:3001   Frontend: see Vite URL below (proxies /super-api to the backend)')
