import { api, endpoint } from '../services/client'
import type { Analysis, Finding, Question } from '../types/preflight'
export const names = {
  time: 'Project Time Machine',
  dual: 'Dual Perspective AI',
  graph: 'Requirement Ripple Effect',
  simulation: 'Change simulation',
}
export type Kind = keyof typeof names
export const stages = [
  'Discovery',
  'Planning',
  'Design',
  'Development',
  'Integration',
  'Testing',
  'Delivery',
  'Support',
]
export const active = (s: Summary) =>
  ['queued', 'reading', 'analysing', 'validating', 'saving'].includes(s.status)
export const primary = ['time', 'dual', 'graph'] as const
export const relations = [
  'requires',
  'depends on',
  'affects',
  'enables',
  'conflicts with',
  'requires testing',
  'requires security review',
]
export type Summary = {
  stages?: string[]
  id: string
  kind: Kind
  status: string
  revision: number
  created_at: string
  provider: string
  model: string
  error: string | null
  saved: boolean
  stale: boolean
  counts: Record<string, number>
  highest: string | null
  label: string
  answer_version: number
}
type Issue = {
  id: string
  requirement_ids: string[]
  consequence: string
  severity: string
  question: string
  status: string
  note: string
}
export type Risk = Issue & {
  name: string
  description: string
  stage: number
  question_ids: string[]
  trigger: string
  likelihood: string
  rationale: string
  prevention: string
}
export type Gap = Issue & { client: string; freelancer: string; difference: string; resolution: string }
export type Vertex = {
  id: string
  label: string
  kind: string
  category: string
  provenance: 'ai' | 'analysis'
  reason: string
}
export type Arc = {
  id: string
  source: string
  target: string
  relation: string
  explanation: string
  status: string
  provenance: string
  requirements: string[]
}
export type Range = { node: string; low: number; high: number }
export type Estimate = {
  hours?: number
  rate?: number
  currency: string
  capacity?: number
  tasks: Range[]
}
export type Simulation = {
  graph_id: string
  graph_revision: number
  target: string
  change: string
  description: string
  include_suggested: boolean
  estimate: Estimate
}
export type Explanation = {
  impact: string
  scope: string
  workload: string
  budget: string
  timeline: string
  testing: string
  security: string
  new_dependencies: string[]
  obsolete: string[]
  questions: string[]
}
export type Report = {
  levels: Record<string, number>
  paths: Record<string, string>
  deliverables: string[]
  new_links: string[]
  obsolete_links: string[]
  hours: string[]
  cost: string[]
  days: string[]
  currency: string
}
export type Study = Summary & {
  options: { stages?: string[]; simulation?: Simulation }
  result: {
    risks: Risk[]
    gaps: Gap[]
    nodes: Vertex[]
    edges: Arc[]
    report: Report | null
    explanation: Explanation | null
  }
  facts: Finding[]
  questions: Question[]
  links: Record<string, string>
  events: {
    subject: string
    action: string
    note: string
    created_at: string
    details: Record<string, unknown>
  }[]
}
export type Operation = 'review' | 'question' | 'agreement' | 'discard' | 'apply' | 'save'
export type Desk = {
  target?: string
  run: Analysis
  s: Study
  busy: boolean
  locked: boolean
  act: (type: Operation, data?: Record<string, unknown>) => Promise<boolean>
  launch: (k: Kind | 'all', plan?: Simulation, regen?: boolean) => void
  open: (id: string) => void
  interview: (id: string) => void
  pending: boolean
}
export function intel<T>(r: Analysis, path = '', method = 'GET', payload?: Record<string, unknown>) {
  return api<T>(
    endpoint(r) + '/intelligence' + path,
    method,
    payload && { sequence: r.sequence, ...payload },
  )
}
export function when(t: string) {
  return new Date(t).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
