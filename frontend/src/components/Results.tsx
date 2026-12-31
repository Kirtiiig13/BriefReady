import { useState, useRef } from 'react'
import { ArrowRight, Check, ChevronRight, FileText, MessageSquareQuote, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { categories, observations, questions, sample } from '../utils/sample'
import { Action, SwitchView } from './UI'

export function Evidence({ quote = '' }: { quote?: string }) {
  const idx = quote ? sample.indexOf(quote) : -1
  return (
    <blockquote>
      {idx === -1 ? (
        sample
      ) : (
        <>
          {sample.slice(0, idx)}
          <motion.mark key={quote} initial={{ opacity: 0.35 }} animate={{ opacity: 1 }}>
            {quote}
          </motion.mark>
          {sample.slice(idx + quote.length)}
        </>
      )}
    </blockquote>
  )
}
export function Brief() {
  return (
    <div className="brief">
      <h3>Online shop</h3>
      <p>Build a storefront with product pages, payment options and an admin panel.</p>
      <strong>Requested deliverables</strong>
      {observations.slice(0, 3).map((o) => (
        <div className="deliverable" key={o.label}>
          <Check size={17} />
          {o.label}
        </div>
      ))}
      <strong>Decisions still open</strong>
      <p>
        Agree on the launch date, budget, design direction, payment methods, admin tools and delivery
        needs before estimating.
      </p>
    </div>
  )
}
export function Readiness() {
  return (
    <div className="readiness">
      <span className="technical">Sample readiness</span>
      <h3>Needs clarification</h3>
      <p>The client has named the core features. Timing and cost still need agreement.</p>
    </div>
  )
}
export function Questions() {
  return (
    <ol className="questions">
      {questions.map((q, i) => (
        <li key={q}>
          <span>{'0' + (i + 1)}</span>
          {q}
        </li>
      ))}
    </ol>
  )
}
export function Findings({
  category,
  active,
  select,
}: {
  category: number
  active: number
  select: (id: number) => void
}) {
  return (
    <div className={'finding ' + ['green', 'amber', 'coral'][category]}>
      <h4>{categories[category]}</h4>
      {observations.map(
        (o, i) =>
          o.group === category && (
            <button key={o.label} aria-pressed={active === i} onClick={() => select(i)}>
              {o.label}
              <ChevronRight size={16} />
            </button>
          ),
      )}
    </div>
  )
}
export function SampleResults() {
  const [tab, change] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  function show(index: number) {
    change(index)
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' }))
  }
  const [active, select] = useState(0)
  const current = observations[active]
  return (
    <div ref={panel} className="result-panel">
      <div className="result-tabs">
        {['Request', 'Analysis', 'Questions', 'Project brief'].map((t, i) => (
          <button key={t} aria-pressed={i === tab} onClick={() => show(i)}>
            {t}
            {tab === i && <motion.i layoutId="sample-tab" />}
          </button>
        ))}
      </div>
      <div className="result-content">
        <div className="sample-source">
          <div className="technical">
            <MessageSquareQuote size={17} /> Sample client request
          </div>
          <Evidence quote={tab === 1 ? current.quote : ''} />
          {tab === 1 && (
            <div className="evidence-note" aria-live="polite">
              <strong>{current.quote ? 'Source highlighted' : 'No source text'}</strong>
              <p>{current.note}</p>
            </div>
          )}
          {tab === 3 && <Readiness />}
        </div>
        <div className="result-switch">
          <SwitchView id={tab}>
            {tab === 0 && (
              <div className="demo-start">
                <FileText size={37} />
                <h3>What’s in scope?</h3>
                <p>
                  Follow one online shop from a short message to a draft brief. Every result here is a
                  prepared example.
                </p>
              </div>
            )}
            {tab === 1 && (
              <>
                <p className="hint">Select a finding to check its source.</p>
                {categories.map((c, i) => (
                  <Findings key={c} category={i} active={active} select={select} />
                ))}
              </>
            )}
            {tab === 2 && (
              <>
                <h3>Ask the client</h3>
                <Questions />
              </>
            )}
            {tab === 3 && <Brief />}
          </SwitchView>
          <Action variant={tab === 3 ? 'outline' : ''} onClick={() => show((tab + 1) % 4)}>
            {['Analyse sample', 'View questions', 'See project brief', 'Replay demo'][tab]}
            {tab === 3 ? <RotateCcw size={16} /> : <ArrowRight className="arrow" />}
          </Action>
        </div>
      </div>
    </div>
  )
}
