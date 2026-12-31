import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  MessageCirclePlus,
  ShieldCheck,
  UserRound,
  CodeXml,
} from 'lucide-react'
import { Action, SwitchView } from '../components/UI'
import type { Desk, Study, Gap, Risk } from './model'

export function Sources({ s, ids, request }: { s: Study; ids: string[]; request: string }) {
  const facts = s.facts.filter((f) => ids.includes(f.id))
  const [at, pick] = useState(0)
  const f = facts[at] || facts[0]
  if (!f) return null
  const quote = f.evidence.find((x) => x.source_type === 'request')
  const parts = Array.from(request)
  return (
    <div className="br-source">
      <div className="technical">Source evidence</div>
      {facts.length > 1 && (
        <div className="br-row">
          {facts.map((x, i) => (
            <button className="br-chip" key={x.id} aria-pressed={x.id === f.id} onClick={() => pick(i)}>
              {x.initial_text.slice(0, 54)}
            </button>
          ))}
        </div>
      )}
      <p>
        <strong>{f.category}</strong> · {f.initial_text}
      </p>
      {quote && (
        <blockquote>
          {parts.slice(Math.max(0, quote.start - 72), quote.start).join('')}
          <mark>{quote.quote}</mark>
          {parts.slice(quote.end, quote.end + 72).join('')}
          <small>
            Request v{quote.source_version} · characters {quote.start}–{quote.end}
          </small>
        </blockquote>
      )}
      {quote && (
        <details>
          <summary>Full client request</summary>
          <blockquote>
            {parts.slice(0, quote.start).join('')}
            <mark>{quote.quote}</mark>
            {parts.slice(quote.end).join('')}
          </blockquote>
        </details>
      )}
      {!quote && <small>No supporting request quote for this finding.</small>}
      {s.questions
        .filter((q) => q.requirement_id === f.id)
        .map((q) => (
          <div key={q.id} className="br-answer">
            {q.text}
            <small>
              {q.settled
                ? 'Client-confirmed'
                : q.conflict
                  ? 'Conflicting'
                  : q.answer
                    ? 'Working note'
                    : 'Open question'}
            </small>
            {q.answer && (
              <blockquote>
                {q.answer.text}
                <small>Answer v{q.answer.version}</small>
              </blockquote>
            )}
          </div>
        ))}
    </div>
  )
}
export function Ask({ desk, subject, question }: { desk: Desk; subject: string; question: string }) {
  const id = desk.s.links[subject]
  return (
    <div className="br-ask">
      <div className="technical">Suggested clarification</div>
      <p>{question}</p>
      <button
        className="text-link"
        disabled={desk.busy || (!id && desk.locked)}
        onClick={() => (id ? desk.interview(id) : desk.act('question', { subject }))}
      >
        <MessageCirclePlus size={16} />
        {id ? 'Open in interview' : 'Add to interview'}
      </button>
    </div>
  )
}
function Filters({
  children,
  value,
  set,
}: {
  children: ReactNode
  value: string
  set: (v: string) => void
}) {
  return (
    <div className="br-tools br-filters">
      <div className="br-row">
        {['all', 'critical', 'high', 'medium', 'low'].map((x) => (
          <button key={x} className={'br-chip ' + x} aria-pressed={x === value} onClick={() => set(x)}>
            {x === 'all' ? 'All severities' : x}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
function Status({ v }: { v: Gap | Risk }) {
  return (
    <div className="br-row">
      <span className={'br-pill ' + v.severity}>{v.severity}</span>
      <span className="br-pill">{v.status}</span>
      {'likelihood' in v && <small>Likelihood · {v.likelihood}</small>}
    </div>
  )
}
function RiskPanel({ risk, desk }: { risk: Risk; desk: Desk }) {
  const [note, type] = useState('')
  const disabled = desk.locked || desk.busy
  const submit = (action: string) => desk.act('review', { subject: risk.id, action, note: note.trim() })
  return (
    <div className="br-risk-body">
      <div>
        <Status v={risk} />
        <h3>{risk.name}</h3>
        <p>{risk.description}</p>
        <dl>
          {[
            ['Trigger', risk.trigger],
            ['Possible consequence', risk.consequence],
            ['Why this rating', risk.rationale],
            ['Prevention', risk.prevention],
          ].map(([label, t]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{t}</dd>
            </div>
          ))}
        </dl>
        {risk.note && (
          <div className="br-note">
            <CheckCircle2 size={17} />
            {risk.note}
          </div>
        )}
        {!desk.locked && (
          <>
            <label className="field">
              Review note
              <input
                maxLength={1200}
                placeholder="How will this risk be reduced?"
                value={note}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <div className="br-row mt-3">
              <button
                className="br-button"
                disabled={disabled || !note.trim()}
                onClick={() => submit('mitigated')}
              >
                <ShieldCheck size={16} /> Mark mitigated
              </button>
              <button
                className="text-link"
                disabled={disabled}
                onClick={() => submit(risk.status === 'open' ? 'acknowledged' : 'open')}
              >
                {risk.status === 'open' ? 'Acknowledge' : 'Reopen'}
              </button>
            </div>
          </>
        )}
      </div>
      <div>
        <Sources s={desk.s} ids={risk.requirement_ids} request={desk.run.original_request} />
        <Ask desk={desk} subject={risk.id} question={risk.question} />
      </div>
    </div>
  )
}
export function TimeMachine(desk: Desk) {
  const [severity, set] = useState('all'),
    [stage, pick] = useState(-1),
    [opened, expand] = useState<string | null>(desk.target || null)
  const reduce = useReducedMotion()
  const risks = desk.s.result.risks,
    stages = desk.s.options.stages || []
  const group = risks.filter(
    (r) =>
      (severity === 'all' || r.severity === severity) && (!desk.pending || r.status !== 'mitigated'),
  )
  const list = group.filter((r) => stage === -1 || r.stage === stage).sort((a, b) => a.stage - b.stage)
  const choose = (i: number) => {
    pick(i)
    expand(null)
  }
  const open = opened === null ? list[0]?.id : opened
  return (
    <>
      <p className="br-fine">
        Hypothetical scenarios · {risks.length} assessed ·{' '}
        {risks.filter((x) => x.status !== 'mitigated').length} unresolved. Answers never close risks
        automatically.
      </p>
      <Filters
        value={severity}
        set={(v) => {
          set(v)
          choose(-1)
        }}
      >
        <select aria-label="Filter stage" value={stage} onChange={(e) => choose(+e.target.value)}>
          <option value="-1">All stages</option>
          {stages.map((label, i) => (
            <option key={i} value={i}>
              {label}
            </option>
          ))}
        </select>
      </Filters>
      <div className="panel br-rail" style={{ '--cols': stages.length } as React.CSSProperties}>
        <motion.div className="br-line" initial={{ scaleX: reduce ? 1 : 0 }} animate={{ scaleX: 1 }} />
        {stages.map((label, i) => {
          const events = group.filter((r) => r.stage === i)
          const critical = events.some((v) => v.severity === 'critical' && v.status !== 'mitigated')
          return (
            <motion.button
              key={label}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : i * 0.055 }}
              className={critical ? 'br-critical' : ''}
              onClick={() => choose(stage === i ? -1 : i)}
              aria-pressed={stage === i}
              title={events.map((x) => x.name).join(' · ') || label}
            >
              <span className="br-node">{String(i + 1).padStart(2, '0')}</span>
              <span className="br-stage">{label}</span>
              {!!events.length && (
                <span className={'br-flag ' + (critical ? 'critical' : events[0].severity)}>
                  {events.length > 1 ? events.length + ' risks' : events[0].name}
                </span>
              )}
            </motion.button>
          )
        })}
      </div>
      <div className="br-stack">
        {list.map((v, i) => (
          <motion.article
            className="panel br-risk"
            key={v.id}
            initial={{ opacity: 0, y: reduce ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : Math.min(0.25, i * 0.045) }}
          >
            <button
              className="br-toggle"
              onClick={() => expand(open === v.id ? '' : v.id)}
              aria-expanded={open === v.id}
            >
              <span className={'br-pill ' + v.severity}>{v.severity}</span>
              <strong>{v.name}</strong>
              <small>
                {stages[v.stage]} · {v.status}
              </small>
              <ChevronDown size={17} />
            </button>
            {open === v.id && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <RiskPanel risk={v} desk={desk} />
              </motion.div>
            )}
          </motion.article>
        ))}
        {!list.length && (
          <p className="panel br-empty">
            {risks.length
              ? 'No scenarios match these filters.'
              : 'No supported risk scenarios were returned. Review the requirements before making commitments.'}
          </p>
        )}
      </div>
    </>
  )
}
function Comparison({ g, desk }: { g: Gap; desk: Desk }) {
  const [own, write] = useState(g.status === 'proposed' ? g.note : ''),
    [record, type] = useState(''),
    [confirmed, verify] = useState(false)
  const fact = desk.s.facts.find((f) => f.id === g.requirement_ids[0])!
  const reduce = useReducedMotion()
  const review = (action: string, note = '') => desk.act('review', { subject: g.id, action, note })
  return (
    <article className="panel br-compare">
      <div className="br-tools">
        <Status v={g} />
        <small>Possible interpretations · AI</small>
      </div>
      <h3>{fact.initial_text}</h3>
      <div className="br-split">
        {[g.client, g.freelancer].map((text, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: reduce ? 0 : i ? 15 : -15 }}
            animate={{ opacity: 1, x: 0 }}
            className={'br-side s' + i}
          >
            <div className="technical">
              {i ? <CodeXml size={18} /> : <UserRound size={18} />}
              {i ? 'Freelancer' : 'Client'} perspective
            </div>
            <p>{text}</p>
            {!desk.locked && (
              <button className="text-link" onClick={() => write(text)}>
                Use as my proposal <ArrowRight size={15} />
              </button>
            )}
          </motion.div>
        ))}
        <div className="br-bridge">
          <svg viewBox="0 0 180 52" fill="none" aria-hidden="true">
            <motion.path
              d="M0 26H40Q60 26 72 13L90 4L108 13Q120 26 140 26H180M40 26Q60 26 72 39L90 48L108 39Q120 26 140 26"
              stroke="currentColor"
              strokeWidth="2"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
            />
            <circle cx="90" cy="26" r="7" fill="var(--lime)" stroke="currentColor" strokeWidth="2" />
          </svg>
          <strong>Scope gap</strong>
        </div>
      </div>
      <div className="br-shared">
        <div className="technical">Shared understanding · recorded evidence</div>
        <p>
          {fact.category === 'confirmed'
            ? fact.text
            : 'No explicit agreement recorded for this requirement.'}
        </p>
      </div>
      <div className="br-two">
        <div>
          <dl>
            {[
              ['Unresolved difference', g.difference],
              ['Possible consequence', g.consequence],
              ['Suggested resolution', g.resolution],
            ].map(([label, text]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <Sources s={desk.s} ids={g.requirement_ids} request={desk.run.original_request} />
        </div>
        <div>
          <Ask desk={desk} subject={g.id} question={g.question} />
          {g.note && (
            <div className="br-note">
              <strong>{g.status === 'agreed' ? 'Recorded client decision' : 'Your proposal'}</strong>
              <p>{g.note}</p>
            </div>
          )}
          {!desk.locked && (
            <>
              <label className="field mt-4">
                My proposed scope
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={own}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Enter a proposal or select a reading above"
                />
              </label>
              <div className="br-row mt-3">
                <button
                  className="br-button"
                  disabled={!own.trim() || desk.busy}
                  onClick={() => review('proposed', own)}
                >
                  Save proposal
                </button>
                <button
                  className="text-link"
                  disabled={desk.busy}
                  onClick={() => review(g.status === 'rejected' ? 'open' : 'rejected')}
                >
                  {g.status === 'rejected' ? 'Reopen gap' : 'Reject suggestion'}
                </button>
              </div>
              <details className="br-approval">
                <summary>Record client agreement</summary>
                <p>
                  Use a statement from the client. Saving records an interview answer and makes current
                  analyses outdated.
                </p>
                <label className="field">
                  Client decision
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={record}
                    onChange={(e) => {
                      type(e.target.value)
                      verify(false)
                    }}
                  />
                </label>
                <label className="verify">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => verify(e.target.checked)}
                  />
                  The client explicitly confirmed this interpretation.
                </label>
                <Action
                  disabled={desk.busy || !confirmed || !record.trim()}
                  onClick={() =>
                    desk.act('agreement', {
                      subject: g.id,
                      action: 'agreed',
                      note: record,
                      confirmation: true,
                    })
                  }
                >
                  Record decision
                </Action>
              </details>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
export function Perspectives(desk: Desk) {
  const [severity, set] = useState('all'),
    [selected, pick] = useState(desk.target || '')
  const options = desk.s.result.gaps.filter(
    (g) =>
      (severity === 'all' || severity === g.severity) &&
      (!desk.pending || !['agreed', 'rejected'].includes(g.status)),
  )
  const current = options.find((g) => g.id === selected) || options[0]
  return (
    <>
      <Filters value={severity} set={set}>
        <select
          aria-label="Compare requirement"
          value={current?.id || ''}
          onChange={(e) => pick(e.target.value)}
        >
          {options.map((v, i) => (
            <option value={v.id} key={v.id}>
              {i + 1}.{' '}
              {desk.s.facts.find((f) => f.id === v.requirement_ids[0])?.initial_text.slice(0, 67)}
            </option>
          ))}
        </select>
      </Filters>
      {current ? (
        <SwitchView id={current.id}>
          <Comparison desk={desk} g={current} />
        </SwitchView>
      ) : (
        <p className="panel br-empty">No gaps to show for this selection.</p>
      )}
    </>
  )
}
