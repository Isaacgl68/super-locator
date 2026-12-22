import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildApp } from '../src/app.js'

// Single-server deployment: the built frontend has two entry pages.
let app, dir
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'super-static-'))
  mkdirSync(join(dir, 'admin'))
  writeFileSync(join(dir, 'index.html'), 'USER APP')
  writeFileSync(join(dir, 'admin', 'index.html'), 'ADMIN APP')
  app = await buildApp({ dbFiles: { en: ':memory:' }, staticDir: dir, logger: false })
})
after(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

const get = (url) => app.inject({ method: 'GET', url })

test('end user app is the default entry point', async () => {
  for (const url of ['/', '/search', '/some/deep/link']) {
    const res = await get(url)
    assert.equal(res.statusCode, 200, url)
    assert.equal(res.body, 'USER APP', url)
  }
})

test('/admin paths get the admin app', async () => {
  for (const url of ['/admin', '/admin/', '/admin/?storeId=1000', '/admin?storeId=1000', '/admin/stores/1000']) {
    const res = await get(url)
    assert.equal(res.statusCode, 200, url)
    assert.equal(res.body, 'ADMIN APP', url)
  }
})

test('unknown API routes still 404', async () => {
  assert.equal((await get('/super-api/nope')).statusCode, 404)
  assert.equal((await get('/administrator')).body, 'USER APP')
})
