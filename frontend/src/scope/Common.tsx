import { type ReactNode, type ButtonHTMLAttributes } from 'react'
import { LoaderCircle, ArrowUpRight, Sparkles } from 'lucide-react'
import { date, waiting, type Desk, type Tool, type Event, type Fields } from './model'
export function Btn({
  children,
  primary = false,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button type="button" {...p} className={'br-button ' + (primary ? 'sc-solid' : '')}>
      {children}
    </button>
  )
}
export function Box({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section className="panel sc-box">
      {label && <h3>{label}</h3>}
      {children}
    </section>
  )
}
export function Select({
  value,
  label,
  values,
  change,
}: {
  value: string
  label: string
  values: string[]
  change: (s: string) => void
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {[...new Set(values)].filter(Boolean).map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
}
export function Sections({ data }: { data: Fields }) {
  return (
    <div className="sc-paper">
      {Object.entries(data).map(([k, v]) => (
        <section key={k}>
          <h4>{k}</h4>
          <p>{v}</p>
        </section>
      ))}
    </div>
  )
}
export function Log({ events }: { events: Event[] }) {
  return (
    <details>
      <summary>Review history · {events.length}</summary>
      {events.map((e, i) => (
        <div className="sc-entry" key={i}>
          <small>
            {date(e.created_at)} · {e.actor}
          </small>
          <strong>{e.action}</strong> {e.note}
        </div>
      ))}
    </details>
  )
}
export function Generate({
  desk,
  kind,
  opts,
  disabled = false,
  label,
}: {
  desk: Desk
  kind: Tool
  opts?: object
  disabled?: boolean
  label: string
}) {
  const j = desk.data.jobs.find((x) => x.kind === kind),
    running = j && waiting(j)
  return (
    <div className="sc-stack">
      {running ? (
        <div className="sc-running br-tools" role="status">
          <LoaderCircle className="animate-spin" size={18} />
          <strong>{j.status}…</strong>
          <Btn onClick={() => desk.send('/jobs/' + j.id + '/cancel', {})}>Cancel</Btn>
        </div>
      ) : (
        <div className="br-row">
          <Btn
            primary
            onClick={() => desk.ask(kind, { regenerate: !!j, ...opts })}
            disabled={disabled || desk.busy || desk.run.outdated}
          >
            <Sparkles size={16} />
            {label}
          </Btn>
          {j && (
            <small>
              {j.provider} / {j.model} · {date(j.created_at)} · {j.stale ? 'outdated' : j.status}
            </small>
          )}
        </div>
      )}
      {j?.error && (
        <p className="notice" role="alert">
          {j.error}
        </p>
      )}
    </div>
  )
}
export function Question({ desk, id, click }: { desk: Desk; id?: string; click: () => void }) {
  return id ? (
    <Btn onClick={() => desk.go('interview', id)}>
      Open question <ArrowUpRight size={16} />
    </Btn>
  ) : (
    <Btn onClick={click}>Add to interview</Btn>
  )
}
