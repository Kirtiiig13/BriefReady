import { useState, useRef, useEffect } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  CheckCircle2,
  CircleHelp,
  CircleDashed,
  Lightbulb,
  ArrowUpRight,
  ArrowRight,
  Quote,
  MessagesSquare,
  FileText,
  AlertCircle,
} from 'lucide-react'
import type { Analysis, Category, Finding } from '../types/preflight'
import { Action, SwitchView } from './UI'

const groups = [
  ['confirmed', 'Confirmed', CheckCircle2, 'green'],
  ['unclear', 'Unclear', CircleHelp, 'amber'],
  ['missing', 'Missing', CircleDashed, 'coral'],
  ['suggested', 'Suggested', Lightbulb, 'indigo'],
] as const
type Props = {
  run: Analysis
  go: (index: number, category?: Category | 'all', question?: string) => void
}
export function Overview({ run, go }: Props) {
  const open = run.questions.filter((q) => !q.settled)
  const conflicts = run.questions.filter((q) => q.conflict)
  const reduce = useReducedMotion()
  return (
    <>
      <nav className="journey" aria-label="Preflight progress">
        <button onClick={() => go(1)}>
          <span>01 · Understand</span>
          {run.findings.length} findings
        </button>
        <button onClick={() => go(2)}>
          <span>02 · Clarify</span>
          {run.questions.length - open.length} of {run.questions.length} settled
        </button>
        <button onClick={() => go(4)}>
          <span>03 · Plan & agree</span>Risks and approvals ↗
        </button>
        <button onClick={() => go(3)}>
          <span>04 · Document</span>
          {run.brief?.needs_update ? 'Update available' : 'Draft ' + run.brief?.revision}
        </button>
      </nav>
      <div className="pf-counts">
        {groups.map(([key, label, Icon, tint], i) => (
          <motion.button
            key={key}
            whileHover={{ y: -3 }}
            onClick={() => go(1, key)}
            className={'panel metric ' + tint}
          >
            <span>
              <Icon size={20} />
            </span>
            <ArrowUpRight size={17} />
            <motion.b
              initial={{ opacity: 0, y: reduce ? 0 : 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : i * 0.06 }}
            >
              {run.findings.filter((f) => f.category === key).length}
            </motion.b>
            {label}
          </motion.button>
        ))}
      </div>
      <div className="pf-overview">
        <div className="panel pf-box">
          <div className="technical">
            <MessagesSquare size={16} /> Scope decisions
          </div>
          <h2>
            {open.length === 0
              ? 'No open questions'
              : open.length + ' open question' + (open.length === 1 ? '' : 's')}
          </h2>
          {!!conflicts.length && <p className="problem">{conflicts.length} conflicts to review</p>}
          {open.slice(0, 3).map((q) => (
            <button key={q.id} className="open-row" onClick={() => go(2, 'all', q.id)}>
              <span className={'priority ' + q.priority}>{q.priority}</span>
              {q.text}
              <ArrowUpRight size={16} />
            </button>
          ))}
          <button className="text-link mt-5" onClick={() => go(2)}>
            Review interview <ArrowRight size={16} />
          </button>
        </div>
        <div className="brief-cover">
          <span className="technical">
            <FileText size={17} /> Working draft · r{run.brief?.revision}
          </span>
          <h2>Project brief</h2>
          <p>
            {run.brief?.needs_update
              ? 'New answers are waiting. Update the draft to include them.'
              : 'A draft built from supported statements. Suggestions and working notes stay separate.'}
          </p>
          <Action variant="lime" onClick={() => go(3)}>
            Open brief <ArrowRight className="arrow" />
          </Action>
        </div>
      </div>
      <p className="pf-caption">
        Check the source before making commitments. A matching quote verifies the wording. You decide
        whether it answers the question.
      </p>
    </>
  )
}

function SourcePanel({ run, f }: { run: Analysis; f: Finding }) {
  const [pick, set] = useState(f.evidence.length - 1)
  const citation = f.evidence[pick]
  const answer = run.questions.find((q) => q.answer && q.answer.id === citation?.answer_id)?.answer
  const raw = answer?.text ?? run.original_request
  // Python uses Unicode code points. JS slice uses UTF-16 units. Split once by code point.
  const points = Array.from(raw)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const mark = ref.current
    if (mark && mark.parentElement) mark.parentElement.scrollTop = mark.offsetTop - 50
  }, [pick, f.id])
  return (
    <aside className="panel pf-box evidence-source">
      <div className="technical">
        <Quote size={15} /> {answer ? 'Recorded answer' : 'Client request'} · v
        {citation?.source_version ?? run.project_version}
      </div>
      {f.evidence.length > 1 && (
        <div className="source-toggle">
          {f.evidence.map((e, i) => (
            <button key={i} aria-pressed={i === pick} onClick={() => set(i)}>
              {e.source_type} {i + 1}
            </button>
          ))}
        </div>
      )}
      <div className="source-copy" tabIndex={0}>
        {citation && points.slice(citation.start, citation.end).join('') === citation.quote ? (
          <>
            {points.slice(0, citation.start).join('')}
            <motion.mark ref={ref} initial={{ opacity: 0.45 }} animate={{ opacity: 1 }}>
              {citation.quote}
            </motion.mark>
            {points.slice(citation.end).join('')}
          </>
        ) : (
          raw
        )}
      </div>
      <div className="source-note">
        {citation ? (
          <>
            <strong>
              {answer
                ? answer.client_confirmed
                  ? 'Recorded as client-confirmed'
                  : 'Working note only'
                : 'Exact supporting statement'}
            </strong>
            <div>
              Characters {citation.start}–{citation.end} · end excluded
            </div>
          </>
        ) : (
          <>
            <strong>No supporting statement</strong>
            <div>
              {f.category === 'missing'
                ? 'Ask the client for this information.'
                : 'Optional suggestion outside confirmed scope.'}
            </div>
          </>
        )}
        {f.warning && <p className="problem mt-3">{f.warning}</p>}
      </div>
      {answer && (
        <details>
          <summary>Original request</summary>
          <p>{run.original_request}</p>
        </details>
      )}
    </aside>
  )
}

export function Intelligence({
  run,
  start,
  go,
  initial,
}: Props & { initial?: string; start: Category | 'all' }) {
  const [group, set] = useState(start)
  const [focus, choose] = useState<string>(initial || '')
  const shown = run.findings.filter((f) => group === 'all' || f.category === group)
  const f = shown.find((x) => x.id === focus) || shown[0]
  const source = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  return (
    <div>
      <div className="pf-pills">
        <button aria-pressed={group === 'all'} onClick={() => set('all')}>
          All {run.findings.length}
        </button>
        {groups.map(([key, name]) => (
          <button key={key} aria-pressed={group === key} onClick={() => set(key)}>
            {name} {run.findings.filter((x) => x.category === key).length}
          </button>
        ))}
      </div>
      {!f ? (
        <div className="panel stopped">
          <AlertCircle />
          <h2>No {group} findings</h2>
          <button className="text-link" onClick={() => set('all')}>
            View all findings
          </button>
        </div>
      ) : (
        <div className="evidence-grid">
          <div ref={source} className="source-slot">
            <SwitchView id={f.id}>
              <SourcePanel f={f} run={run} />
              {run.questions
                .filter(
                  (q) =>
                    q.requirement_id === f.id ||
                    q.sources?.some((link) => link.requirement_ids.includes(f.id)),
                )
                .map((q) => (
                  <button key={q.id} className="source-decision" onClick={() => go(2, 'all', q.id)}>
                    <small>
                      {q.settled ? 'Settled' : 'Review in interview'} ·{' '}
                      {q.sources?.[0]?.origin || 'Core analysis'} ↗
                    </small>
                    {q.text}
                  </button>
                ))}
            </SwitchView>
          </div>
          <div className="finding-list">
            {shown.map((row, i) => {
              const [, label, Icon, tint] = groups.find((x) => x[0] === row.category)!
              return (
                <motion.button
                  key={row.id}
                  className={'panel intel-row ' + tint}
                  aria-pressed={row.id === f.id}
                  initial={{ opacity: 0, y: reduce ? 0 : 9 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : Math.min(0.05 * i, 0.22) }}
                  onClick={(event) => {
                    choose(row.id)
                    if (event.detail && window.innerWidth <= 800)
                      source.current?.scrollIntoView({ block: 'start' })
                  }}
                >
                  <span>
                    <Icon size={15} />
                    {label}
                  </span>
                  <small>{row.roles?.length ? row.roles.join(' · ') : row.kind}</small>
                  <p>{row.text}</p>
                  {row.warning && <small className="problem">{row.warning}</small>}
                </motion.button>
              )
            })}
            <button className="text-link" onClick={() => go(2)}>
              Review questions <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
