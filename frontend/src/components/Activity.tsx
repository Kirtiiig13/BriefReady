import { Link } from 'react-router-dom'
import { ArrowUpRight, CheckCircle2, FileClock } from 'lucide-react'
import type { Summary } from '../types/project'
import type { Activity } from '../services/client'
function action(a: Activity) {
  if (a.state === 'outdated') return 'Review updated request'
  if (!a.analysis) return 'Continue writing'
  if (a.state === 'failed' || a.state === 'cancelled') return 'Review analysis'
  if (a.state !== 'completed') return 'Check progress'
  if (a.pending) return 'Review changes'
  if (a.scope && a.approvals < 2) return 'Review approvals'
  if (a.blockers) return 'Review blockers'
  return 'Open preflight'
}
function target(id: string, a: Activity) {
  const base = '/app/projects/' + id
  if (!a.analysis || a.state === 'outdated') return base
  const tool = a.pending
    ? 'shield'
    : a.scope && a.approvals < 2
      ? 'lock'
      : a.blockers
        ? 'readiness'
        : ''
  return base + '/preflight/' + a.analysis + (tool ? '?tool=' + tool : '')
}
export function Continue({ items, feed }: { items: Summary[]; feed: Record<string, Activity> }) {
  const p = items[0],
    a = feed[p.id]
  if (!a) return null
  const needs = items.filter((x) => {
    const b = feed[x.id]
    return (
      b &&
      (b.pending ||
        b.blockers ||
        (b.scope && b.approvals < 2) ||
        ['failed', 'outdated', 'cancelled'].includes(b.state))
    )
  })
  return (
    <section className="resume">
      <article>
        <div className="eyebrow">
          <FileClock size={16} /> Last edited · {a.analysis ? 'Analysis ' + a.state : 'Request saved'}
        </div>
        <h2>{p.name}</h2>
        <p>{a.description || p.client_name || 'Private browser workspace'}</p>
        <Link to={target(p.id, a)}>
          {action(a)} <ArrowUpRight size={17} />
        </Link>
      </article>
      <div className="panel priorities">
        <h2>{needs.length ? 'Needs attention' : 'Project status'}</h2>
        {needs.length ? (
          needs.slice(0, 3).map((x) => (
            <Link key={x.id} to={target(x.id, feed[x.id])}>
              <span>
                {x.name}
                <small>{action(feed[x.id])}</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
          ))
        ) : (
          <>
            <p>
              <CheckCircle2 size={16} /> {p.status} · {p.client_name || p.name}
            </p>
            <p>
              {a.approved
                ? 'Scope v' + a.approved + ' approved'
                : a.analysis
                  ? 'No approved scope yet'
                  : 'Start with the original client message. You can save your request before analysis.'}
            </p>
          </>
        )}
      </div>
    </section>
  )
}
export function Snapshot({ a }: { a: Activity }) {
  return (
    <div className="snapshot">
      <span>{a.analysis ? 'Analysis · ' + a.state : 'No analysis yet'}</span>
      {a.score !== null && (
        <span>
          Last saved · {a.score}/100 · {a.blockers} blockers
          {a.assessed ? ' · ' + new Date(a.assessed).toLocaleDateString('en-GB') : ''}
        </span>
      )}
      {a.scope && (
        <span>
          Scope v{a.scope} · {a.approvals}/2 approvals
        </span>
      )}
      {!!a.pending && <span>{a.pending} open changes</span>}
    </div>
  )
}
