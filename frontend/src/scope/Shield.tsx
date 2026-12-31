import { useState } from 'react'
import { motion } from 'motion/react'
import { type Change, type Idea, type Desk, type Job, type Version } from './model'
import { Btn, Box, Log, Select } from './Common'
function Simulation({ d, value, set }: { d: Desk; value: string; set: (v: string) => void }) {
  const sims = d.list.filter((x) => x.kind === 'simulation' && !x.stale && x.status === 'completed')
  return (
    <>
      <label>
        Ripple estimate
        <select value={value} onChange={(e) => set(e.target.value)}>
          <option value="">No estimate attached</option>
          {sims.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <small>Choose a simulation for this request. Without one, cost and effort stay unknown.</small>
    </>
  )
}
export function NewChange({ desk: d, j, x, v }: { desk: Desk; j: Job; x: Idea; v: Version }) {
  const [op, pick] = useState(
      x.classification === 'removal' ? 'remove' : x.classification === 'modification' ? 'modify' : 'add',
    ),
    [sim, set] = useState('')
  return (
    <details>
      <summary>Create change request</summary>
      <form
        className="sc-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = Object.fromEntries(new FormData(e.currentTarget))
          await d.send(
            '/changes',
            { ...form, study_id: j.id, subject: x.id, operation: op, simulation_id: sim },
            'POST',
            'Change recorded',
          )
        }}
      >
        <Select label="Operation" value={op} values={['add', 'modify', 'remove']} change={pick} />
        {op !== 'add' && (
          <label>
            Baseline requirement
            <select required name="target">
              <option value="">Choose a requirement</option>
              {Object.entries(v.snapshot.requirements).map(([id, a]) => (
                <option key={id} value={id}>
                  {a.text}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Requested by
          <input name="requested_by" maxLength={100} required />
        </label>
        <label>
          Reason for change
          <input name="reason" maxLength={600} required />
        </label>
        <label>
          Proposed wording
          <textarea name="wording" maxLength={2400} defaultValue={x.excerpt} required />
        </label>
        <label>
          Delivery impact (optional, shared on application)
          <input name="delivery" maxLength={1200} />
        </label>
        <Simulation d={d} value={sim} set={set} />
        <Btn primary type="submit" disabled={d.busy}>
          Save change draft
        </Btn>
      </form>
    </details>
  )
}
function Row({ c, desk: d }: { c: Change; desk: Desk }) {
  const [step, set] = useState(''),
    [sim, attach] = useState('')
  const data = c.data
  const next = c.next.includes(step) ? step : c.next[0]
  return (
    <Box>
      <div className="br-tools">
        <span className="technical">
          CR / {c.id.slice(0, 8)} · {data.approved ? 'Approved' : 'Draft'} v{data.number}
        </span>
        <motion.b key={c.status} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="br-pill">
          {c.status}
        </motion.b>
      </div>
      <h3>
        {data.operation} · {data.wording}
      </h3>
      <p>
        {data.requested_by} · {data.reason}
      </p>
      <blockquote>{data.original}</blockquote>
      <p>
        {data.delivery}{' '}
        {data.estimate ? 'Estimate only · ' + data.estimate : 'No cost estimate recorded.'}
      </p>
      {data.simulation && (
        <Btn onClick={() => d.go('simulation', c.simulation_id)}>
          Impact · {data.simulation.description}
        </Btn>
      )}
      <Log events={d.data.events.filter((e) => e.change === c.id)} />
      {next && !d.run.outdated && (
        <form
          key={c.revision}
          className="sc-stack"
          onSubmit={async (e) => {
            e.preventDefault()
            const fields = Object.fromEntries(new FormData(e.currentTarget))
            const res = await d.send(
              '/changes/' + c.id,
              {
                ...fields,
                confirm: !!fields.confirm,
                status: next,
                revision: c.revision,
                simulation_id: c.status === 'accepted' ? null : sim || null,
              },
              'PATCH',
              next === 'applied' ? 'New draft created. Both approvals are required.' : 'Status updated',
            )
            if (res) {
              set('')
              attach('')
            }
          }}
        >
          <div className="sc-pair">
            <Select label="Move to" values={c.next} value={next} change={set} />
            <label>
              Reviewed by
              <input name="actor" required maxLength={100} />
            </label>
          </div>
          <label>
            Review note
            <input name="note" maxLength={1200} />
          </label>
          {c.status !== 'accepted' && !c.simulation_id && <Simulation d={d} value={sim} set={attach} />}
          {['applied', 'accepted'].includes(next) && (
            <label>
              <input type="checkbox" required name="confirm" />{' '}
              {next === 'applied'
                ? 'Create a new draft from this version and require both approvals again.'
                : 'I accept this proposed change for drafting. This does not authorise a charge.'}
            </label>
          )}
          <Btn primary type="submit" disabled={d.busy}>
            {next === 'applied' ? 'Apply change' : 'Update change'}
          </Btn>
        </form>
      )}
      {c.result_id && <Btn onClick={() => d.go('versions', c.result_id)}>Compare new draft</Btn>}
    </Box>
  )
}
export function Changes({ desk: d }: { desk: Desk }) {
  return (
    <>
      <h3>Change requests · {d.data.changes.length}</h3>
      {d.data.changes.map((c) => (
        <Row key={c.id} c={c} desk={d} />
      ))}
    </>
  )
}
