import { useEffect, useRef, useState } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, ShieldAlert } from 'lucide-react'
import { type Desk, date } from './model'
import { Box, Btn, Generate } from './Common'
export function Gauge({ score }: { score: number }) {
  const reduce = useReducedMotion()
  const previous = useRef(score)
  const [shown, tick] = useState(score)
  useEffect(() => {
    const from = previous.current
    previous.current = score
    if (reduce || from === score) {
      tick(score)
      return
    }
    const sequence = animate(from, score, { duration: 0.48, onUpdate: (v) => tick(Math.round(v)) })
    return () => sequence.stop()
  }, [score, reduce])
  return (
    <div
      className="sc-gauge"
      role="meter"
      aria-label="Readiness"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 190 190" fill="none">
        <circle cx="95" cy="95" r="85" stroke="currentColor" opacity=".25" strokeDasharray="1 6" />
        <circle cx="95" cy="95" r="73" stroke="currentColor" opacity=".15" strokeWidth="10" />
        <motion.circle
          cx="95"
          cy="95"
          r="73"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          transform="rotate(-90 95 95)"
          initial={{ pathLength: reduce ? score / 100 : 0 }}
          animate={{ pathLength: score / 100 }}
          transition={{ duration: reduce ? 0 : 1.1 }}
        />
      </svg>
      <strong>
        {shown}
        <small> / 100</small>
      </strong>
    </div>
  )
}
export default function Ready({ desk: d }: { desk: Desk }) {
  const { readiness: r, assessments: h, jobs } = d.data
  const [exclude, set] = useState(r.exclusions),
    [picked, pick] = useState(''),
    [only, filter] = useState(false),
    reduce = useReducedMotion()
  const prior =
      h.find((x) => x.id === picked) ||
      (h[0]?.score === r.score && !h[0].stale && h.length > 1 ? h[1] : h[0]),
    ai = jobs.find((x) => x.kind === 'explain' && x.status === 'completed' && !x.stale)
  return (
    <>
      <div className="sc-split">
        <Box>
          <div className="sc-banner">
            <Gauge score={r.score} />
            <div>
              <span className="technical">{r.provisional ? 'Provisional' : 'Planning indicator'}</span>
              <h3>{r.level}</h3>
              <p>{r.blockers} critical blockers</p>
              {prior && (
                <small>
                  {r.score - prior.score >= 0 ? '+' : ''}
                  {r.score - prior.score} points since {date(prior.created_at)}
                </small>
              )}
            </div>
          </div>
          <p>
            Independent of approvals. A high score cannot clear critical blockers or guarantee delivery.
          </p>
          {h[0]?.stale && (
            <p className="notice">
              Evidence changed since the last saved assessment. This preview uses current data.
            </p>
          )}
          <details>
            <summary>Adjust applicability</summary>
            <p>Exclude only irrelevant dimensions. State why. Unassessed work earns no points.</p>
            {r.dimensions.slice(2).map((x) => (
              <label key={x.name}>
                {x.name} · N/A reason
                <input
                  maxLength={300}
                  placeholder="Leave blank if applicable"
                  value={exclude[x.name] || ''}
                  onChange={(e) => set({ ...exclude, [x.name]: e.target.value })}
                />
              </label>
            ))}
          </details>
          <Btn
            primary
            disabled={d.busy || d.run.outdated}
            onClick={() =>
              d
                .send(
                  '/assess',
                  {
                    exclusions: Object.fromEntries(Object.entries(exclude).filter(([, v]) => v.trim())),
                  },
                  'POST',
                  'Assessment saved',
                )
                .then(() => pick(''))
            }
          >
            Recalculate & save
          </Btn>
        </Box>
        <Box label="Readiness breakdown">
          {r.dimensions.map((x, i) => (
            <div key={x.name}>
              <div className="br-tools">
                <b>{x.name}</b>
                <small>
                  {x.state === 'measured' ? x.done + ' / ' + x.total + ' resolved' : x.state} ·{' '}
                  {x.points} / {x.weight} pts
                </small>
              </div>
              <div className="sc-track">
                <motion.i
                  initial={{ scaleX: reduce ? x.points / x.weight : 0 }}
                  animate={{ scaleX: x.points / x.weight }}
                  transition={{ duration: reduce ? 0 : 0.55, delay: reduce ? 0 : i * 0.045 }}
                />
              </div>
              {x.reason && <small>{x.reason}</small>}
            </div>
          ))}
        </Box>
      </div>
      <Box>
        <div className="br-tools">
          <h3>
            <ShieldAlert size={20} /> Next decisions · {r.tips.length}
          </h3>
          <Btn aria-pressed={only} onClick={() => filter(!only)}>
            {only ? 'Show all' : 'Critical only'} · {r.blockers}
          </Btn>
        </div>
        {r.tips
          .filter((t) => !only || t.blocker)
          .map((t, i) => (
            <motion.button
              className="sc-tip"
              key={t.id + t.text + i}
              initial={{ opacity: reduce ? 1 : 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : Math.min(i, 8) * 0.035 }}
              onClick={() => d.go(t.target, t.id)}
            >
              <span className={'br-pill ' + (t.blocker ? 'critical' : '')}>
                {t.blocker ? 'Blocker' : t.target}
              </span>
              {t.text}
              <ArrowUpRight size={17} />
            </motion.button>
          ))}
        {!(only ? r.blockers : r.tips.length) && <p>Nothing outstanding in this view.</p>}
        <Generate desk={d} kind="explain" label="Explain assessment" />
        {ai && (
          <p>
            AI suggestion · {ai.result.explanation} {ai.result.recommendation}
          </p>
        )}
      </Box>
      <Box label="Assessment history">
        {!h.length && <p>Save the current assessment to compare future scores.</p>}
        {h.map((x) => (
          <div key={x.id} className="br-tools">
            <Btn onClick={() => pick(x.id)} aria-pressed={prior?.id === x.id}>
              {date(x.created_at)} · {x.score} / 100
            </Btn>
            <small>
              {x.stale ? 'Historical inputs' : x.level} · {x.blockers} blockers
            </small>
          </div>
        ))}
        {prior && (
          <details>
            <summary>Compare selected assessment with now</summary>
            {prior.dimensions.map((x, i) => (
              <p key={x.name}>
                {x.name} · {x.points} → {r.dimensions[i].points} {x.reason}
              </p>
            ))}
          </details>
        )}
      </Box>
    </>
  )
}
