// A Vercel routing file is read before the build. Update it locally, then commit it.
import { readFileSync, writeFileSync } from 'node:fs'
import { loadEnv } from 'vite'

const path = new URL('../vercel.json', import.meta.url)
const config = JSON.parse(readFileSync(path, 'utf8'))
const first = config.rewrites[0]
function requireValue(ok, message) {
  if (!ok) {
    console.error(message)
    process.exit(1)
  }
}
requireValue(first.source === '/api/:path*', 'Put the API rewrite first.')
const [action, target] = process.argv.slice(2)
const suffix = '/api/:path*'
const host =
  action === 'set' ? (target || '').replace(/\/$/, '') : first.destination.slice(0, -suffix.length)
requireValue(
  /^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com$/.test(host) &&
    !host.includes('your-service'),
  'Set the real Render HTTPS origin first. From frontend run npm run set-backend -- followed by the service URL, without any path.',
)
if (action === 'set') {
  first.destination = host + suffix
  writeFileSync(path, JSON.stringify(config, null, 2) + '\n')
  console.log(
    'Updated frontend/vercel.json. Commit and push it before importing or redeploying on Vercel.',
  )
} else {
  requireValue(
    action === 'check' && first.destination === host + suffix,
    'Check the Vercel API destination.',
  )
  const vars = loadEnv('production', process.cwd(), 'VITE_')
  requireValue((vars.VITE_API_BASE ?? '/api/v1') === '/api/v1', 'The Vercel API base must be /api/v1.')
  requireValue(
    Object.keys(vars).every((k) => k === 'VITE_API_BASE' || k.startsWith('VITE_VERCEL_')),
    'Unexpected public VITE_ setting. Remove private values and unused variables from the frontend.',
  )
  console.log(
    'Routing configuration valid. Verify the remote health endpoint and secure cookie after deployment.',
  )
}
