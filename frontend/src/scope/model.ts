import type { Analysis, Finding } from '../types/preflight'
import type { Summary } from '../intelligence/model'
import { endpoint } from '../services/client'
export const url = (a: Analysis) => endpoint(a) + '/scope'
export { base } from '../services/client'
export type Fields = Record<string, string>
export type Tool = 'hidden' | 'stress' | 'owners' | 'criteria' | 'shield' | 'explain'
export const titles = {
  hidden: 'HiddenScope',
  stress: 'Requirement Stress Test',
  owners: 'Responsibility Tracker',
  criteria: 'Acceptance Criteria',
  shield: 'ScopeShield',
  readiness: 'DealReady',
  versions: 'ScopeDNA',
  lock: 'MutualLock',
  explain: 'Readiness explanation',
}
export type Tab = keyof typeof titles | ''
export type Item = {
  kind: 'owners' | 'criteria'
  requirement: string
  name: string
  description: string
  priority: string
  owner: string
  resources: string
  dependencies: string
  due: string
  missing: boolean
  essential: boolean
  given: string
  when: string
  then: string
  deliverable: string
  notes: string
  status: string
  record: string
}
export type Saved = Item & { id: string; source: string; created_at: string; revision: number }
export type Idea = {
  id: string
  status: string
  question: string
  name: string
  category: string
  priority: string
  severity: string
  description: string
  related: string
  evidence: string[]
  requirement_ids: string[]
  relevance: string
  owner: string
  consequence: string
  plan_id?: string
  graph?: string
  note: string
  condition: string
  coverage: string
  quote: string
  section: string
  weakness: string
  mitigation: string
  risk_id?: string
  risk_name?: string
  excerpt: string
  citation: string
  classification: string
  action: string
  explanation: string
  impact: string
}
export type Job = {
  id: string
  revision: number
  created_at: string
  kind: Tool
  status: string
  provider: string
  model: string
  stale: boolean
  error: string
  options: { message: string; number: number; approved: boolean; version: string }
  links: Fields
  result: { items?: Idea[]; explanation?: string; recommendation?: string }
}
export type Event = { actor: string; note: string; action: string; created_at: string; change: string }
export type Version = {
  id: string
  number: number
  created_at: string
  status: string
  locked: boolean
  current: boolean
  actor: string
  origin: string
  parent: string
  reason: string
  shared: Fields
  links: { id: string; expires_at: string; state: string }[]
  approvals: { actor: string; role: string; created_at: string }[]
  events: Event[]
  snapshot: {
    revision: number
    source: string
    requirements: Record<string, { text: string; category: string; priority: string }>
    brief: Fields
  }
}
export type Tip = { target: string; id: string; blocker: boolean; text: string }
export type Assessment = {
  score: number
  signature: string
  provisional: boolean
  level: string
  blockers: number
  exclusions: Fields
  dimensions: {
    weight: number
    points: number
    name: string
    state: string
    reason: string
    done: number
    total: number
  }[]
  tips: Tip[]
}
export type Change = {
  id: string
  status: string
  revision: number
  next: string[]
  subject: string
  result_id: string
  simulation_id: string
  data: {
    original: string
    operation: string
    reason: string
    number: number
    requested_by: string
    wording: string
    estimate: string
    delivery: string
    approved: boolean
    simulation?: { description: string }
  }
}
export type Board = {
  readiness: Assessment
  assessments: (Assessment & { id: string; created_at: string; stale: boolean })[]
  baseline: string
  versions: Version[]
  changes: Change[]
  jobs: Job[]
  preview: Fields
  events: Event[]
  facts: Finding[]
  items: Saved[]
}
export type Result = { id: string; token?: string; question_id?: string }
export type Desk = {
  data: Board
  run: Analysis
  busy: boolean
  list: Summary[]
  target: string
  go: (tab: string, focus?: string) => void
  send: (path: string, body: object, method?: string, notice?: string) => Promise<Result | undefined>
  ask: (kind: Tool, opts?: object) => void
  refresh: () => void
}
export const waiting = (s: Job) =>
  ['queued', 'reading', 'analysing', 'validating', 'saving'].includes(s.status)
export const eligible = (f: Finding) =>
  f.category === 'confirmed' &&
  [...(f.roles || []), f.kind].some((k) =>
    ['deliverable', 'functional', 'non-functional', 'objective', 'integration'].includes(k),
  )
export const roles = ['Client', 'Freelancer', 'Shared', 'Third party', 'Unassigned']
export const priorities = ['high', 'medium', 'low']
export const date = (s: string) =>
  new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
