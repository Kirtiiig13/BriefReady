// No bearer links, saved credentials, project bodies or cookie values appear in the output.
import { randomUUID } from 'node:crypto'
import { strict as assert } from 'node:assert'
const [arg, mode] = process.argv.slice(2)
const site = new URL(arg)
if (
  site.protocol !== 'https:' ||
  ![site.origin, site.origin + '/'].includes(arg) ||
  (mode && mode !== '--write')
)
  throw new Error('Supply only the public HTTPS origin and optionally --write.')
const check = async (path, options = {}) => {
  const response = await fetch(site.origin + path, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(100000),
  })
  console.log(
    options.method || 'GET',
    path.replace(/\/[0-9a-f-]{36}/gi, '/{project}').split('?')[0],
    response.status,
  )
  return response
}
for (const path of ['/', '/app', '/app/settings', '/review']) {
  const response = await check(path)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') || '', /^text\/html/)
  assert(
    (await response.text()).includes('id="root"'),
    'Expected the BriefReady shell, check public access and SPA rewrites',
  )
}
const api = '/api/v1'
const health = await check(api + '/health')
assert.equal(health.status, 200)
assert.match(health.headers.get('content-type') || '', /^application\/json/)
assert.equal((await health.json()).database, 'connected')
assert.match(health.headers.get('cache-control') || '', /no-store/)
const status = await check(api + '/ai/status')
assert.equal(status.status, 200, 'Check bootstrap, the allow-list and the proxy.')
const provider = await status.json()
console.log('Live AI configured:', provider.configured, '(no model calls)')
if (!mode) {
  console.log('Read-only smoke checks passed. No workspace created.')
  process.exit(0)
}
const session = async () => {
  const r = await check(api + '/session', { method: 'POST', headers: { Origin: site.origin } })
  assert.equal(r.status, 204)
  const header = r.headers.getSetCookie().find((c) => c.startsWith('__Host-br_workspace='))
  assert(
    header &&
      /;\s*secure/i.test(header) &&
      /;\s*httponly/i.test(header) &&
      /samesite=strict/i.test(header) &&
      /;\s*path=\/(?:;|$)/i.test(header) &&
      !/;\s*domain=/i.test(header),
    'Secure host-only cookie was not returned.',
  )
  return {
    Origin: site.origin,
    Cookie: header.split(';')[0],
    'X-Require-Workspace': '1',
    'Content-Type': 'application/json',
  }
}
const headers = await session()
const create = await check(api + '/projects', {
  method: 'POST',
  headers,
  body: JSON.stringify({ name: 'Phase 6 check ' + randomUUID() }),
})
assert.equal(create.status, 201)
const own = await create.json()
assert(/^[0-9a-f-]{36}$/.test(own.id))
const path = api + '/projects/' + own.id
let version = own.version
try {
  assert.equal((await check(path, { headers })).status, 200)
  const other = await session()
  assert.equal((await check(path, { headers: other })).status, 404)
  const edit = await check(path, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ version, description: 'Disposable fixture' }),
  })
  assert.equal(edit.status, 200)
  version = (await edit.json()).version
  assert.equal((await (await check(path, { headers })).json()).description, 'Disposable fixture')
} finally {
  const deleted = await check(path + '?version=' + version, { method: 'DELETE', headers })
  assert.equal(deleted.status, 204, 'Cleanup failed. Inspect the disposable fixture.')
}
console.log('Secure session, CRUD and isolation checks passed. Test project deleted.')
