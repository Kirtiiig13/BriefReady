import { useState, useId } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronDown, Quote } from 'lucide-react'
import type { Analysis } from '../types/preflight'

/** Only the current, unchanged brief can point at the current version of the interview. */
export function BriefEvidence({ run, section }: { run: Analysis; section: string }) {
  const [open, toggle] = useState(false)
  const reduce = useReducedMotion()
  const id = useId()
  const doc = run.brief
  const links = doc?.sources?.[section] ?? []
  if (!links.length || doc?.needs_update) return null
  return (
    <div className="brief-sources">
      <button
        type="button"
        onClick={() => toggle(!open)}
        aria-expanded={open}
        aria-controls={id}
        aria-label={'Evidence for ' + section}
      >
        <Quote size={14} /> Evidence · {links.length} <ChevronDown size={14} />
      </button>
      <div id={id}>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              className="source-details"
              initial={{ opacity: 0, y: reduce ? 0 : -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.16 }}
            >
              {links.map(({ requirement_id, question_id }) => {
                const f = run.findings.find((x) => x.id === requirement_id)
                if (!f) return null
                const q = run.questions.find((x) => x.id === question_id && x.requirement_id === f.id)
                const a = q?.answer
                const quotes = f.evidence.filter((c) => c.source_type === 'request')
                return (
                  <div key={question_id || requirement_id}>
                    {q ? (
                      <>
                        <span className="technical">Interview{a ? ' · v' + a.version : ''}</span>
                        <p>{q.text}</p>
                        {a && (
                          <>
                            <strong>
                              {q.conflict
                                ? 'Under review'
                                : q.settled
                                  ? 'Recorded as client-confirmed'
                                  : a.client_confirmed
                                    ? 'Needs clarification'
                                    : 'Working note'}
                            </strong>
                            <blockquote>{a.text}</blockquote>
                          </>
                        )}
                      </>
                    ) : quotes.length > 0 ? (
                      quotes.map((c) => (
                        <div key={c.start + '-' + c.end}>
                          <span className="technical">
                            Client request · v{c.source_version} · {c.start}–{c.end}
                          </span>
                          <blockquote>{c.quote}</blockquote>
                        </div>
                      ))
                    ) : (
                      <>
                        <span className="technical">
                          {f.category === 'suggested' ? 'Optional suggestion' : 'Open decision'} · No
                          quotation
                        </span>
                        <p>{f.initial_text}</p>
                      </>
                    )}
                  </div>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
