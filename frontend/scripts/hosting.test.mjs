import test from 'node:test'
import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

function sandbox(t) {
  const temp = mkdtempSync(resolve('.hosting-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  mkdirSync(resolve(temp, 'scripts'))
  for (const file of ['scripts/hosting.mjs', 'vercel.json']) copyFileSync(file, resolve(temp, file))
  const run = (args, vars = {}) =>
    spawnSync(process.execPath, ['scripts/hosting.mjs', ...args], {
      cwd: temp,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...vars },
      encoding: 'utf-8',
    })
  const config = () => JSON.parse(readFileSync(resolve(temp, 'vercel.json'), 'utf-8'))
  return { run, config }
}
test('Only bare HTTPS Render origins can be saved', (t) => {
  const { run, config } = sandbox(t)
  const untouched = config()
  for (const url of [
    'http://fixture.onrender.com',
    'https://user@fixture.onrender.com',
    'https://fixture.onrender.com:9000',
    'https://fixture.onrender.com/path',
    'https://fixture.onrender.com?q=x',
    'https://api.invalid',
  ]) {
    assert.notEqual(run(['set', url]).status, 0)
  }
  assert.deepEqual(config(), untouched)
})
test('Hosted build is same-origin, API precedes SPA and secrets stay out of public variables', (t) => {
  const { run, config } = sandbox(t)
  assert.equal(run(['set', 'https://fixture.onrender.com/']).status, 0)
  assert.equal(run(['check']).status, 0)
  assert.equal(run(['check'], { VITE_API_BASE: '/api/v1' }).status, 0)
  assert.notEqual(run(['check'], { VITE_API_BASE: 'https://fixture.onrender.com/api/v1' }).status, 0)
  const result = run(['check'], { VITE_AI_API_KEY: 'redacted-test-field' })
  assert.notEqual(result.status, 0)
  assert(!result.stderr.includes('redacted-test-field'))
  const rules = config().rewrites
  assert.deepEqual(rules[0], {
    source: '/api/:path*',
    destination: 'https://fixture.onrender.com/api/:path*',
  })
  assert.deepEqual(
    rules.slice(1).map((x) => x.source),
    ['/review', '/app', '/app/:path*'],
  )
  assert.ok(rules.slice(1).every((x) => x.destination === '/index.html'))
})
