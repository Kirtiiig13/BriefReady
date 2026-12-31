import { names, type Kind } from '../intelligence/model'
import { useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  FileText,
  MessageCircleQuestion,
  Save,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import type { EditorProps } from '../pages/Preflight'
import { preflight } from '../services/client'
import type { Question, Reply } from '../types/preflight'
import { Action, Modal, SwitchView } from './UI'

type Props = EditorProps & { onBrief: () => void; initial: string }
function spoken(text: string) {
  return text.replace(
    /^What should we agree on for “([a-z_]+)”\?$/,
    (_, label: string) => 'What should we agree on for ' + label.replaceAll('_', ' ') + '?',
  )
}
export default function Interview({ run, busy, perform, dirty, onBrief, initial }: Props) {
  const [id, choose] = useState(initial)
  const [filter, setFilter] = useState('All')
  const [draft, type] = useState<{ text: string; confirm: boolean }>()
  const [review, ask] = useState(false)
  const [notice, say] = useState('')
  const questions = run.questions
  const done = questions.filter((q) => q.answer).length
  const list = questions.filter(
    (q) =>
      filter === 'All' ||
      (filter === 'Answered' && q.answer) ||
      (filter === 'Unanswered' && !q.answer) ||
      (filter === 'Later' && q.state === 'later') ||
      (filter === 'Conflicts' && q.conflict),
  )
  const q = list.find((q) => q.id === id) || list[0]
  const index = list.indexOf(q)
  const text = draft?.text ?? q?.answer?.text ?? ''
  const confirmed = draft?.confirm ?? q?.answer?.client_confirmed ?? false
  const disabled = busy || run.outdated
  const go = (item?: Question, nextFilter = filter) => {
    if (busy || (draft && !window.confirm('Discard this unsaved answer?'))) return
    type(undefined)
    dirty(false)
    choose(item?.id || '')
    setFilter(nextFilter)
    say('')
  }
  const write = (value: string, verified: boolean) => {
    type({ text: value, confirm: verified })
    dirty(true)
    say('')
  }
  async function respond(state: Reply['state'], reviewed = false, advance = false) {
    if (state === 'answered' && !text.trim()) {
      say('Enter a response before saving.')
      return
    }
    const payload: Reply =
      state === 'answered' ? { state, text, client_confirmed: confirmed, reviewed } : { state }
    const ok = await perform(
      () => preflight.reply(run, q.id, payload),
      reviewed
        ? 'Decision reviewed'
        : state === 'answered'
          ? 'Answer saved'
          : state === 'later'
            ? 'Marked for later'
            : 'Question skipped',
    )
    if (ok) {
      type(undefined)
      dirty(false)
      say('')
      choose(
        (advance || state !== 'answered') && list.length > 1
          ? list[(index + 1) % list.length].id
          : q.id,
      )
    }
  }
  async function follow() {
    ask(false)
    await perform(() => preflight.review(run, q.id), 'Follow-up review completed')
  }
  const parent = questions.find((entry) => entry.id === q?.parent_id)
  const finding = run.findings.find((f) => f.id === q?.requirement_id)
  return (
    <>
      <div className="interview-progress">
        <span>
          {done} of {questions.length} answered
        </span>
        <div>
          <motion.i animate={{ scaleX: done / Math.max(1, questions.length) }} />
        </div>
        <button
          className="text-link"
          onClick={() => {
            if (!draft) onBrief()
          }}
          disabled={!!draft || busy}
        >
          Review brief <ArrowRight size={15} />
        </button>
      </div>
      <div className="pf-pills">
        {['All', 'Unanswered', 'Answered', 'Later', 'Conflicts'].map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => go(undefined, k)}>
            {k}
          </button>
        ))}
      </div>
      {q ? (
        <div className="interview-grid">
          <div className="question-list" aria-label="Questions">
            {list.map((x, i) => (
              <button
                className="panel"
                disabled={busy}
                key={x.id}
                aria-pressed={x.id === q.id}
                onClick={() => go(x)}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <p>{spoken(x.text)}</p>
                  <small>
                    {x.parent_id ? 'Follow-up · ' : ''}
                    {x.conflict
                      ? 'Conflict'
                      : x.settled
                        ? 'Client-confirmed'
                        : x.answer
                          ? 'Needs review'
                          : x.state}
                  </small>
                </div>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          <div className="question-slot">
            <SwitchView id={q.id}>
              <section className="panel pf-box question-form">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className={'priority ' + q.priority}>{q.priority} priority</span>
                  <span className="technical">{q.category}</span>
                </div>
                <div className="pf-caption">
                  From {q.sources?.some((x) => x.created) ? '' : 'Core analysis'}
                  {q.sources?.length
                    ? (q.sources.some((x) => x.created) ? '' : ' · ') +
                      [
                        ...new Set(
                          q.sources.map(
                            (x) =>
                              names[x.origin as Kind] ||
                              (
                                {
                                  hidden: 'HiddenScope',
                                  stress: 'Requirement Stress Test',
                                  shield: 'ScopeShield',
                                } as Record<string, string>
                              )[x.origin] ||
                              x.origin,
                          ),
                        ),
                      ].join(' · ')
                    : ''}
                </div>
                <div className="decision-number">
                  Decision {index + 1} of {list.length} · {filter}
                </div>
                <h2>{spoken(q.text)}</h2>
                <div className="question-context">
                  <MessageCircleQuestion size={17} />
                  <span>{parent ? 'Follow-up to “' + parent.text + '”' : finding?.initial_text}</span>
                </div>
                {q.conflict && (
                  <div className="notice">
                    <ShieldAlert size={20} />
                    <div>
                      <strong>Decision needs review</strong>
                      <p>{q.conflict}</p>
                      {q.previous_text && <p>Earlier answer — {q.previous_text}</p>}
                    </div>
                  </div>
                )}
                <label className="field">
                  Your answer
                  <textarea
                    rows={4}
                    value={text}
                    maxLength={2000}
                    disabled={disabled}
                    placeholder="Record the decision or leave a working note…"
                    onChange={(e) => write(e.target.value, false)}
                  />
                </label>
                <label className="verify">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={disabled}
                    onChange={(e) => write(text, e.target.checked)}
                  />
                  The client explicitly confirmed this answer.
                </label>
                <p className="pf-caption">
                  {!draft && q.answer && confirmed && !q.settled && !q.conflict
                    ? 'This answer is still vague. Enter a precise decision to resolve it.'
                    : confirmed
                      ? 'Changing the text clears confirmation. This records your attestation.'
                      : 'Unconfirmed answers stay in working notes.'}
                </p>
                {notice && (
                  <p className="problem" role="alert">
                    {notice}
                  </p>
                )}
                {!run.outdated && (
                  <div className="pf-actions">
                    <Action disabled={busy} onClick={() => respond('answered')}>
                      <Save size={16} /> Save answer
                    </Action>
                    {index < list.length - 1 && (
                      <button
                        type="button"
                        className="text-link"
                        disabled={busy}
                        onClick={() => respond('answered', false, true)}
                      >
                        Save & next
                      </button>
                    )}
                    {q.conflict && q.answer && !draft && (
                      <Action
                        variant="outline"
                        disabled={busy}
                        onClick={() => respond('answered', true)}
                      >
                        <Check size={16} />
                        Accept current decision
                      </Action>
                    )}
                    {!q.answer && !draft && (
                      <>
                        <button disabled={busy} className="text-link" onClick={() => respond('later')}>
                          <Clock size={16} />
                          Later
                        </button>
                        <button
                          disabled={busy}
                          className="text-link"
                          onClick={() => respond('skipped')}
                        >
                          Skip
                        </button>
                      </>
                    )}
                    {draft && (
                      <button
                        className="text-link"
                        disabled={busy}
                        onClick={() => {
                          type(undefined)
                          dirty(false)
                          say('')
                        }}
                      >
                        Discard changes
                      </button>
                    )}
                  </div>
                )}
                <div className="pf-actions next-actions">
                  {q.answer &&
                    !draft &&
                    !q.parent_id &&
                    !disabled &&
                    q.reviewed_version !== q.answer.version && (
                      <button className="text-link" onClick={() => ask(true)}>
                        <Sparkles size={15} />
                        Check for follow-up
                      </button>
                    )}
                  {q.followup_note && <small>{q.followup_note}</small>}
                  {list.length > 1 && (
                    <>
                      {index > 0 && (
                        <button
                          className="text-link"
                          disabled={busy}
                          onClick={() => go(list[index - 1])}
                        >
                          Previous question
                        </button>
                      )}
                      <button
                        className="text-link"
                        disabled={busy}
                        onClick={() => go(list[(index + 1) % list.length])}
                      >
                        Next question <ArrowRight size={15} />
                      </button>
                    </>
                  )}
                </div>
              </section>
            </SwitchView>
          </div>
        </div>
      ) : (
        <div className="panel stopped">
          <Check />
          <h2>No questions in this view</h2>
          <button className="text-link" onClick={() => go(undefined, 'All')}>
            View all questions
          </button>
        </div>
      )}
      {run.brief?.needs_update && !run.outdated && (
        <div className="notice">
          <FileText size={17} />
          New decisions are ready for your brief.
          <button disabled={!!draft || busy} onClick={onBrief}>
            Open brief
          </button>
        </div>
      )}
      <AnimatePresence>
        {review && (
          <Modal title="Review with AI?" onClose={() => ask(false)}>
            <p>
              This sends the original request, interview questions and current answers, including
              working notes, to the configured AI provider for conflict and follow-up review. It may use
              credits.
            </p>
            <div className="actions">
              <Action variant="outline" onClick={() => ask(false)}>
                Cancel
              </Action>
              <Action onClick={follow}>Send for review</Action>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </>
  )
}
