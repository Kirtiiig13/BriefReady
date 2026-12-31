import type { Analysis, Run, Provider, Reply } from '../types/preflight'
import type { Fields, Project, Summary } from '../types/project'
export const base = (import.meta.env.VITE_API_BASE || '/api/v1').replace(/\/$/, '')
export function unavailable(status?: number) {
  if (status === 504)
    return 'The gateway timed out. Reopen the project and check its history before retrying.'
  if (status === 502 || status === 503)
    return 'The server is waking up or unavailable. Wait a minute, then refresh. Check saved results before retrying.'
  return 'Could not reach the BriefReady API. Check your connection and reopen the workspace before retrying.'
}
export async function readResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  const ref = response.headers.get('x-request-id')
  const suffix = ref && /^[a-f0-9]{32}$/.test(ref) ? ' Request ID ' + ref : ''
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error(
      response.ok
        ? 'The API returned a page instead of data. Wait for server startup or check the API proxy.'
        : unavailable(response.status),
    )
  }
  const parsed = await response.json().catch(() => null)
  if (!response.ok || parsed === null) {
    throw new Error(
      (typeof parsed?.detail === 'string' ? parsed.detail : unavailable(response.status)) + suffix,
    )
  }
  return parsed as T
}
async function send<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(base + path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(path.startsWith('/projects') ? { 'X-Require-Workspace': '1' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(
        path.endsWith('follow-up') || path.endsWith('check')
          ? location.protocol === 'https:'
            ? 110000
            : 610000
          : 95000,
      ),
    })
  } catch {
    throw new Error(unavailable())
  }
  return readResponse<T>(response)
}

let connecting: Promise<void> | undefined
async function ready() {
  if (!connecting) {
    // Serialize initial session creation between tabs where Web Locks are available.
    const init = () => send<void>('/session', 'POST')
    connecting = (navigator.locks ? navigator.locks.request('briefready-open', init) : init())
      .then(() => {})
      .catch((e) => {
        connecting = undefined
        throw e
      })
  }
  await connecting
}
export async function api<T>(path: string, method?: string, body?: unknown) {
  await ready()
  return send<T>('/projects' + path, method, body)
}
export type Activity = {
  description: string
  analysis: string | null
  state: string
  score: number | null
  assessed: string | null
  blockers: number | null
  scope: number | null
  approved: number | null
  approvals: number
  pending: number
}
export const projects = {
  activity: async () => {
    await ready()
    return send<Record<string, Activity>>('/workspace-activity')
  },
  list: () => api<Summary[]>(''),
  get: (id: string) => api<Project>('/' + encodeURIComponent(id)),
  create: (fields: Fields) => api<Project>('', 'POST', fields),
  update: (id: string, fields: Partial<Fields> & { version: number }) =>
    api<Project>('/' + id, 'PATCH', fields),
  remove: (id: string, version: number) => api<void>('/' + id + '?version=' + version, 'DELETE'),
  health: () => send<{ status: string; database: string }>('/health'),
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

const runs = (id: string) => '/' + encodeURIComponent(id) + '/analyses'
const runPath = (project: string, id: string) => runs(project) + '/' + encodeURIComponent(id)
export const endpoint = (r: Run) => runPath(r.project_id, r.id)
export const preflight = {
  status: () => send<Provider>('/ai/status'),
  check: async () => {
    await ready()
    return send<{ models: string[]; selected: string; available: boolean }>('/ai/check', 'POST')
  },
  history: (id: string) => api<Run[]>(runs(id)),
  start: (p: Project) => api<Run>(runs(p.id), 'POST', { project_version: p.version, consent: true }),
  detail: (p: string, id: string) => api<Analysis>(runPath(p, id)),
  cancel: (r: Run) => api<Analysis>(endpoint(r) + '/cancel', 'POST'),
  reply: (r: Run, id: string, body: Reply) =>
    api<Analysis>(endpoint(r) + '/questions/' + id, 'PATCH', { ...body, sequence: r.sequence }),
  review: (r: Run, id: string) =>
    api<Analysis>(endpoint(r) + '/questions/' + id + '/follow-up', 'POST', {
      sequence: r.sequence,
      consent: true,
    }),
  generate: (r: Run) => api<Analysis>(endpoint(r) + '/brief/generate', 'POST', { sequence: r.sequence }),
  edit: (r: Run, sections: Record<string, string>) =>
    api<Analysis>(endpoint(r) + '/brief', 'PATCH', { sections, sequence: r.sequence }),
  download: async (r: Run, format: 'pdf' | 'md', revision: number) => {
    const res = await fetch(
      base + '/projects' + endpoint(r) + '/brief/export?format=' + format + '&revision=' + revision,
      {
        credentials: 'include',
        headers: { 'X-Require-Workspace': '1' },
        signal: AbortSignal.timeout(60000),
      },
    )
    if (!res.ok)
      throw new Error((await res.json().catch(() => null))?.detail || 'Export failed. Please retry.')
    if (
      !res.headers
        .get('content-type')
        ?.startsWith(format === 'pdf' ? 'application/pdf' : 'text/markdown')
    )
      throw new Error('Unexpected download format.')
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = 'BriefReady-v' + revision + '.' + format
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 15000)
  },
}
