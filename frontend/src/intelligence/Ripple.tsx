import { useState, useMemo, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Check, ChevronRight, Play, Plus, Save, Trash2, X } from 'lucide-react'
import { Action, Modal } from '../components/UI'
import Network, { distance } from './Network'
import { Sources, Ask } from './Scenarios'
import { relations, type Desk, type Arc, type Vertex, type Simulation, type Range } from './model'

const modes = {
  add: 'Add a requirement',
  remove: 'Remove a requirement',
  modify: 'Modify a requirement',
  constraint: 'Change a constraint',
  deadline: 'Change a deadline',
  integration: 'Change an integration',
}
function LinkRow({ desk, edge, label }: { desk: Desk; edge: Arc; label: (id: string) => string }) {
  const [editing, edit] = useState(false),
    [relation, pick] = useState(edge.relation),
    [note, write] = useState(edge.explanation),
    [reverse, flip] = useState(false)
  async function update(action: string) {
    if (action === 'reject' && !window.confirm('Exclude this relationship from future simulations?'))
      return
    if (await desk.act('review', { subject: edge.id, action, relation, note: note.trim(), reverse })) {
      edit(false)
      flip(false)
    }
  }
  return (
    <article className="br-link-row">
      <div className="br-row">
        <span className="br-pill">{edge.status}</span>
        <small>{edge.provenance === 'ai' ? 'AI proposed' : 'Reviewer edited'}</small>
      </div>
      <p>
        <b>{label(edge.source)}</b> <em>{edge.relation}</em> <b>{label(edge.target)}</b>
      </p>
      <small>{edge.explanation}</small>
      {edge.requirements.length > 0 && (
        <details>
          <summary>Endpoint evidence</summary>
          <Sources s={desk.s} ids={edge.requirements} request={desk.run.original_request} />
        </details>
      )}
      {!desk.locked &&
        (editing ? (
          <div className="br-stack">
            <label className="field">
              Relationship
              <select value={relation} onChange={(e) => pick(e.target.value)}>
                {relations.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Explanation
              <textarea rows={2} maxLength={600} value={note} onChange={(e) => write(e.target.value)} />
            </label>
            <label className="verify">
              <input type="checkbox" checked={reverse} onChange={(e) => flip(e.target.checked)} />{' '}
              Reverse direction
            </label>
            <div className="br-row">
              <button
                className="br-button"
                disabled={desk.busy || !note.trim()}
                onClick={() => update('edit')}
              >
                Save as suggested
              </button>
              <button className="text-link" onClick={() => edit(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="br-row mt-3">
            {edge.status !== 'confirmed' && (
              <button className="text-link" disabled={desk.busy} onClick={() => update('confirm')}>
                <Check size={15} />
                Confirm link
              </button>
            )}
            <button className="text-link" disabled={desk.busy} onClick={() => edit(true)}>
              Edit link
            </button>
            <button
              className="text-link"
              disabled={desk.busy}
              onClick={() => update(edge.status === 'rejected' ? 'restore' : 'reject')}
            >
              {edge.status === 'rejected' ? 'Restore' : 'Reject'}
            </button>
          </div>
        ))}
    </article>
  )
}
function Proposal({
  desk,
  target,
  select,
}: {
  desk: Desk
  target: string
  select: (id: string) => void
}) {
  const vertices = desk.s.result.nodes
  const excerpt = desk.target?.startsWith('change:') ? desk.target.slice(7) : ''
  const [change, mode] = useState(excerpt ? 'add' : 'modify'),
    [description, type] = useState(excerpt),
    [suggested, include] = useState(true),
    [hours, duration] = useState(''),
    [rate, price] = useState(''),
    [currency, money] = useState('INR'),
    [capacity, day] = useState(''),
    [tasks, range] = useState<Range[]>([])
  const choices = vertices.filter((v) => v.provenance === 'analysis' && v.category !== 'suggested')
  const selected = choices.find((v) => v.id === target)
  const next = [...(selected ? [selected] : []), ...vertices].find(
    (v) => !tasks.some((t) => t.node === v.id),
  )
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!selected || !description.trim()) return
    const plan: Simulation = {
      change,
      description: description.trim(),
      target: selected.id,
      graph_id: desk.s.id,
      graph_revision: desk.s.revision,
      include_suggested: suggested,
      estimate: {
        ...(!tasks.length && hours ? { hours: +hours } : {}),
        ...(rate ? { rate: +rate } : {}),
        currency,
        ...(capacity ? { capacity: +capacity } : {}),
        tasks,
      },
    }
    desk.launch('simulation', plan)
  }
  return (
    <form id="proposal" className="br-form panel br-stack" onSubmit={submit}>
      <div className="technical">What if?</div>
      <h3>Simulate a change</h3>
      {excerpt && (
        <p className="notice">
          Copied from ScopeShield. Check the operation and choose the related requirement before
          continuing.
        </p>
      )}
      <label className="field">
        Change type
        <select value={change} onChange={(e) => mode(e.target.value)}>
          {Object.entries(modes).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        {change === 'add' ? 'Connect new requirement to' : 'Selected requirement'}
        <select value={selected?.id || ''} required onChange={(e) => select(e.target.value)}>
          <option value="">Select a source requirement</option>
          {choices.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label.slice(0, 96)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Proposed change
        <textarea
          value={description}
          onChange={(e) => type(e.target.value)}
          required
          maxLength={2000}
          rows={3}
          placeholder="Describe what would change and why."
        />
      </label>
      <label className="verify">
        <input type="checkbox" checked={suggested} onChange={(e) => include(e.target.checked)} />
        Include suggested links in traversal
      </label>
      <details className="br-estimate">
        <summary>Optional effort and cost</summary>
        <div className="br-number">
          <label className="field">
            Extra hours
            <input
              type="number"
              placeholder="Hours"
              min="0"
              max="1000000"
              step="0.01"
              disabled={!!tasks.length}
              value={hours}
              onChange={(e) => duration(e.target.value)}
            />
          </label>
          <label className="field">
            Hourly rate
            <input
              type="number"
              placeholder="Rate"
              min="0"
              max="1000000"
              step="0.01"
              value={rate}
              onChange={(e) => price(e.target.value)}
            />
          </label>
          <label className="field">
            Currency
            <select value={currency} onChange={(e) => money(e.target.value)}>
              {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'AED', 'JPY'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Hours per day
            <input
              type="number"
              placeholder="Capacity"
              min="0.01"
              max="24"
              step="0.01"
              value={capacity}
              onChange={(e) => day(e.target.value)}
            />
          </label>
        </div>
        <small>Use total hours or one range per affected node. Only the entered tasks count.</small>
        {tasks.map((t, i) => (
          <div className="br-range" key={i}>
            <select
              aria-label={'Task ' + (i + 1)}
              value={t.node}
              onChange={(e) =>
                range(tasks.map((r, j) => (j === i ? { ...r, node: e.target.value } : r)))
              }
            >
              {vertices
                .filter((v) => t.node === v.id || !tasks.some((x) => x.node === v.id))
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
            </select>
            {(['low', 'high'] as const).map((k) => (
              <label className="field" key={k}>
                {k} hours
                <input
                  min={k === 'low' ? 0 : t.low}
                  step=".01"
                  max={1000000}
                  type="number"
                  required
                  value={t[k]}
                  onChange={(e) =>
                    range(tasks.map((r, j) => (i === j ? { ...r, [k]: +e.target.value } : r)))
                  }
                />
              </label>
            ))}
            <button
              type="button"
              className="icon"
              aria-label="Remove range"
              onClick={() => range(tasks.filter((_, j) => j !== i))}
            >
              <X size={15} />
            </button>
          </div>
        ))}
        {next && tasks.length < 32 && (
          <button
            className="text-link mt-3"
            type="button"
            onClick={() => range([...tasks, { node: next.id, low: 0, high: 0 }])}
          >
            <Plus size={15} /> Add task range
          </button>
        )}
      </details>
      <Action type="submit" disabled={desk.busy || !selected || !description.trim()}>
        <Play size={16} /> Run simulation
      </Action>
      <small>
        Draft only. Your original request stays unchanged until you explicitly apply an edit.
      </small>
    </form>
  )
}

function ApplyPanel({ desk, plan }: { desk: Desk; plan: Simulation }) {
  const [dialog, show] = useState(false),
    [ok, confirm] = useState(false)
  const original = desk.run.original_request
  const [request, write] = useState(
    plan.change === 'add' ? original + '\n' + plan.description : original,
  )
  return (
    <>
      <Action disabled={desk.busy} onClick={() => show(true)}>
        Apply change <ChevronRight size={15} />
      </Action>
      {dialog && (
        <Modal title="Review the new request" onClose={() => show(false)}>
          <p>Proposed change · {plan.description}</p>
          <p>
            Edit the full request below to describe the exact new scope. Only use client-approved
            wording. All previous briefs and the earlier analysis stay in history.
          </p>
          <label className="field mt-3">
            Revised client request
            <textarea
              rows={6}
              maxLength={50000}
              value={request}
              onChange={(e) => {
                write(e.target.value)
                confirm(false)
              }}
            />
          </label>
          <label className="verify">
            <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />I have
            reviewed the entire new request and want to create a new version.
          </label>
          <div className="actions">
            <Action variant="outline" onClick={() => show(false)}>
              Cancel
            </Action>
            <Action
              disabled={!ok || desk.busy || !request.trim() || request.trim() === original.trim()}
              onClick={() => {
                show(false)
                void desk.act('apply', { confirm: true, request })
              }}
            >
              Confirm new version
            </Action>
          </div>
        </Modal>
      )}
    </>
  )
}
function ImpactPanel({ desk, label }: { desk: Desk; label: (key: string) => string }) {
  const { s } = desk,
    plan = s.options.simulation!,
    report = s.result.report!,
    x = s.result.explanation!,
    e = plan.estimate
  const reduced = useReducedMotion()
  const keys = Object.keys(report.levels)
  const direct = keys.filter((k) => report.levels[k] === 1)
  const indirect = keys.filter((k) => report.levels[k] > 1)
  const obsolete = report.obsolete_links
    .map((id) => s.result.edges.find((a) => a.id === id)!)
    .map((a) => label(a.source) + ' → ' + label(a.target))
  const lines = (name: string, values: string[]) => (
    <div>
      <dt>{name}</dt>
      <dd>
        {values.length ? (
          <ul>
            {values.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        ) : (
          'None identified'
        )}
      </dd>
    </div>
  )
  return (
    <motion.section
      className="br-impact"
      initial={{ opacity: 0, y: reduced ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: reduced ? 0 : Math.min(1.35, Math.max(...Object.values(report.levels)) * 0.18),
      }}
    >
      <div className="panel br-box">
        <div className="technical">
          Graph traversal ·{' '}
          {plan.include_suggested ? 'including proposed links' : 'confirmed links only'}
        </div>
        <h3>
          {direct.length} direct · {indirect.length} indirect
        </h3>
        <dl>
          {lines('Direct impact', direct.map(label))}
          {lines('Indirect impact', indirect.map(label))}
          {lines('Affected deliverables', report.deliverables.map(label))}
          {report.new_links.length > 0 && lines('New connection to', report.new_links.map(label))}
          {obsolete.length > 0 && lines('Links to review for removal', obsolete)}
        </dl>
        <div className="br-money">
          <div className="technical">Calculated from your inputs</div>
          {!report.hours.length ? (
            <p>Insufficient information for a numerical estimate.</p>
          ) : (
            <>
              <h3>{report.hours.join(' – ')} hours</h3>
              <p>
                {report.cost.length
                  ? report.currency + ' ' + report.cost.join(' – ') + ' at ' + e.rate + ' / hour'
                  : 'Cost requires an hourly rate.'}
              </p>
              <p>
                {report.days.length
                  ? report.days.join(' – ') + ' effort days at ' + e.capacity + ' hours / day'
                  : 'Effort days require daily capacity.'}
              </p>
              {e.tasks.map((t) => (
                <small key={t.node}>
                  {label(t.node)} · {t.low}–{t.high} h
                </small>
              ))}
              <small>
                Effort days measure work. Calendar delays depend on availability and sequencing.
              </small>
            </>
          )}
        </div>
      </div>
      <div className="panel br-box">
        <div className="technical">AI interpretation · hypothetical</div>
        <h3>{x.impact} impact</h3>
        <dl>
          {(['scope', 'workload', 'testing', 'security', 'budget', 'timeline'] as const).map((k) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{x[k]}</dd>
            </div>
          ))}
          {lines('Possible new dependencies', x.new_dependencies)}
          {lines('Possibly obsolete', x.obsolete)}
        </dl>
        {x.questions.map((q, i) => (
          <Ask key={i} desk={desk} subject={String(i)} question={q} />
        ))}
      </div>
    </motion.section>
  )
}
export default function Ripple(desk: Desk) {
  const { s } = desk,
    plan = s.options.simulation,
    report = s.result.report
  const [focus, choose] = useState(
    plan?.change === 'add'
      ? 'proposal'
      : plan?.target ||
          s.result.edges.find((e) => e.id === desk.target)?.source ||
          s.result.nodes.find((n) => n.category !== 'suggested')?.id ||
          '',
  )
  const [all, show] = useState(false)
  const nodes = useMemo(
    () =>
      plan?.change === 'add'
        ? [
            {
              id: 'proposal',
              label: plan.description,
              category: 'proposed',
              kind: 'change',
              provenance: 'ai',
              reason: 'User-specified proposal',
            } as Vertex,
            ...s.result.nodes,
          ]
        : s.result.nodes,
    [plan, s.result.nodes],
  )
  const edges = useMemo(
    () =>
      plan?.change === 'add'
        ? [
            {
              id: 'attachment',
              source: 'proposal',
              target: plan.target,
              relation: 'affects',
              explanation: 'Selected by you for this simulation',
              provenance: 'reviewer',
              status: 'confirmed',
              requirements: [plan.target],
            },
            ...s.result.edges,
          ]
        : s.result.edges,
    [plan, s.result.edges],
  )
  const node = nodes.find((n) => n.id === focus)
  const label = (key: string) => nodes.find((x) => x.id === key)?.label || 'Unknown'
  const activeEdges = useMemo(
    () => edges.filter((e) => !plan || plan.include_suggested || e.status === 'confirmed'),
    [edges, plan],
  )
  const relevant = activeEdges.filter(
    (e) =>
      (all || desk.pending || e.source === focus || e.target === focus) &&
      (!desk.pending || e.status === 'suggested'),
  )
  return (
    <>
      {plan && (
        <div className="br-plan panel">
          <div>
            <small>
              {plan.change} · {label(plan.target)}
            </small>
            <p>{plan.description}</p>
          </div>
          <div className="br-row">
            {!desk.run.outdated && !s.saved && (
              <button className="text-link" disabled={desk.busy} onClick={() => desk.act('save')}>
                <Save size={16} />
                Save simulation
              </button>
            )}
            {!desk.run.outdated && (
              <button
                className="text-link"
                disabled={desk.busy}
                onClick={() => {
                  if (
                    window.confirm('Discard this simulation? The project request will stay the same.')
                  )
                    void desk.act('discard')
                }}
              >
                <Trash2 size={15} />
                Discard
              </button>
            )}
            {!desk.locked && <ApplyPanel desk={desk} plan={plan} />}
            <button className="text-link" onClick={() => desk.open(plan.graph_id)}>
              Source graph
            </button>
          </div>
        </div>
      )}
      {!plan && !desk.locked && (
        <div className="sim-strip">
          <span>
            {desk.target?.startsWith('change:')
              ? 'Proposal from ScopeShield'
              : 'Test a change without updating your baseline'}
          </span>
          <button
            className="br-button"
            onClick={() => {
              const form = document.getElementById('proposal')
              form?.querySelector('select')?.focus({ preventScroll: true })
              form?.scrollIntoView({ block: 'start' })
            }}
          >
            Go to simulation ↓
          </button>
        </div>
      )}
      <Network
        title={plan ? 'Propagation map' : 'Dependency map'}
        vertices={nodes}
        edges={activeEdges}
        report={report}
        focus={focus}
        choose={choose}
      />
      {plan && <ImpactPanel desk={desk} label={label} />}
      <div className={'br-bottom ' + (plan || desk.locked ? 'solo' : '')}>
        <section className="br-box panel">
          {node && (
            <>
              <div className="technical">
                Selected node · {node.kind}
                {report ? ' · ' + distance(report.levels[node.id]) : ''}
              </div>
              <h3>{node.label}</h3>
              <small>
                {node.category} ·{' '}
                {node.reason || (node.provenance === 'ai' ? 'Proposed by AI' : 'Project analysis')}
              </small>
              {node.provenance === 'analysis' && (
                <Sources ids={[node.id]} request={desk.run.original_request} s={s} />
              )}
            </>
          )}
          <div className="br-tools mt-5">
            <b>
              {desk.pending ? 'Pending links' : 'Relationships'} · {relevant.length}
            </b>
            {!desk.pending && (
              <button className="text-link" onClick={() => show(!all)}>
                {all ? 'Selected only' : 'Show all links'}
              </button>
            )}
          </div>
          <p className="br-fine">
            Review confirms a relationship only. A prerequisite can affect its dependents. Conflicts
            propagate both ways.
          </p>
          {relevant.map((edge) => (
            <LinkRow
              key={edge.id}
              desk={{ ...desk, locked: desk.locked || !!plan }}
              edge={edge}
              label={label}
            />
          ))}
        </section>
        {!plan && !desk.locked && <Proposal desk={desk} target={focus} select={choose} />}
      </div>
    </>
  )
}
