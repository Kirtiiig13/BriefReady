export type Category = 'confirmed' | 'unclear' | 'missing' | 'suggested'
export type Evidence = {
  quote: string
  start: number
  end: number
  source_type: 'request' | 'answer'
  source_version: number
  answer_id: string | null
  client_confirmed: boolean
  requirement_id: string
}
export type Finding = {
  id: string
  category: Category
  initial_category: Category
  roles?: string[]
  original_kind?: string
  kind: string
  text: string
  initial_text: string
  warning: string | null
  evidence: Evidence[]
}
export type Answer = {
  id: string
  text: string
  version: number
  client_confirmed: boolean
  reviewed: boolean
}
export type Question = {
  sources?: {
    origin: string
    study_id: string
    subject: string
    requirement_ids: string[]
    created: boolean
  }[]
  id: string
  requirement_id: string
  parent_id: string | null
  category: string
  text: string
  priority: 'high' | 'medium' | 'low'
  state: 'open' | 'answered' | 'later' | 'skipped'
  answer: Answer | null
  previous_text: string | null
  conflict: string | null
  settled: boolean
  followup_note: string | null
  reviewed_version: number | null
}
export type Revision = {
  version: number
  origin: string
  edited: string[]
  sections: Record<string, string>
  created_at: string
}
export type Brief = {
  sources?: Record<string, { requirement_id: string; question_id: string | null }[]>
  revision: number
  needs_update: boolean
  revisions: Revision[]
}
export const stages = [
  'queued',
  'reading',
  'extracting',
  'classifying',
  'validating',
  'questions',
  'brief',
] as const
export type Status = (typeof stages)[number] | 'completed' | 'cancelled' | 'failed' | 'outdated'
export type Run = {
  id: string
  project_id: string
  project_version: number
  status: Status
  error: string | null
  created_at: string
  sequence: number
  provider: string
  model: string
  outdated: boolean
}
export type Analysis = Run & {
  original_request: string
  findings: Finding[]
  questions: Question[]
  brief: Brief | null
}
export type Provider = { provider: string; model: string; configured: boolean; problem: string | null }
export type Reply = {
  state: 'answered' | 'later' | 'skipped'
  text?: string
  client_confirmed?: boolean
  reviewed?: boolean
}
export const running = (s: Status) => stages.some((v) => v === s)
export const route = (run: Run) => '/app/projects/' + run.project_id + '/preflight/' + run.id
