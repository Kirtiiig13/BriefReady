import { useState } from 'react'
import { CheckCircle2, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { eligible, roles, priorities, type Desk, type Item, type Saved } from './model'
import { Box, Btn, Select, Generate } from './Common'
const ownerStates = ['unassigned', 'proposed', 'agreed', 'in progress', 'completed', 'blocked']
const testStates = ['suggested', 'proposed', 'reviewed', 'agreed', 'rejected']
const agreed = ['agreed', 'in progress', 'completed']
type Props = { desk: Desk; kind: 'owners' | 'criteria' }
function Edit({ desk: d, kind, old, close }: { old?: Saved; close: () => void } & Props) {
  const owner = kind === 'owners',
    facts = d.data.facts.filter((f) => (owner ? f.category !== 'suggested' : eligible(f)))
  const empty: Item = {
    kind,
    requirement: facts.find((f) => f.id === d.target)?.id || facts[0]?.id || '',
    name: '',
    status: owner ? 'unassigned' : 'proposed',
    priority: 'medium',
    owner: 'Unassigned',
    description: '',
    due: '',
    resources: '',
    dependencies: '',
    notes: '',
    given: '',
    when: '',
    then: '',
    record: '',
    deliverable: '',
    missing: false,
    essential: true,
  }
  const [row, set] = useState<Item>(
    old
      ? (Object.fromEntries(Object.keys(empty).map((k) => [k, old[k as keyof Item]])) as Item)
      : empty,
  )
  const [confirmed, confirm] = useState(false)
  function field(label: string, key: keyof Item, required = false) {
    return (
      <label>
        {label}
        <input
          value={String(row[key])}
          maxLength={key === 'name' ? 180 : key === 'deliverable' ? 400 : 1200}
          type={key === 'due' ? 'date' : 'text'}
          required={required}
          onChange={(e) => set({ ...row, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <Box label={old ? 'Edit item' : owner ? 'New responsibility' : 'New criterion'}>
      <form
        className="sc-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await d.send(
              '/items' + (old ? '/' + old.id : ''),
              { data: row, revision: old?.revision || 0, confirm: confirmed },
              old ? 'PATCH' : 'POST',
              'Item saved',
            )
          )
            close()
        }}
      >
        <label>
          Related requirement
          <select
            value={row.requirement}
            onChange={(e) => set({ ...row, requirement: e.target.value })}
          >
            {facts.map((f) => (
              <option value={f.id} key={f.id}>
                {f.text}
              </option>
            ))}
          </select>
        </label>
        {field(owner ? 'Task name' : 'Criterion name', 'name', true)}
        {field('Description', 'description')}
        {field('Related deliverable', 'deliverable')}
        <div className="sc-pair">
          <Select
            label="Priority"
            values={priorities}
            value={row.priority}
            change={(priority) => set({ ...row, priority })}
          />
          <Select
            label="Status"
            values={owner ? ownerStates : testStates}
            value={row.status}
            change={(status) =>
              set({ ...row, status, owner: status === 'unassigned' ? 'Unassigned' : row.owner })
            }
          />
        </div>
        {owner ? (
          <>
            <div className="sc-pair">
              <Select
                label="Owner"
                values={roles}
                value={row.owner}
                change={(owner) =>
                  set({
                    ...row,
                    owner,
                    status:
                      owner === 'Unassigned'
                        ? 'unassigned'
                        : row.status === 'unassigned'
                          ? 'proposed'
                          : row.status,
                  })
                }
              />
              {field('Due date (optional)', 'due')}
            </div>
            {field('Required resources', 'resources')}
            {field('Dependencies', 'dependencies')}
            <label>
              <input
                type="checkbox"
                checked={row.essential}
                onChange={(e) => set({ ...row, essential: e.target.checked })}
              />{' '}
              Essential to delivery
            </label>
            <label>
              <input
                type="checkbox"
                checked={row.missing}
                onChange={(e) => set({ ...row, missing: e.target.checked })}
              />{' '}
              Resource missing
            </label>
          </>
        ) : (
          <>
            <p>
              For a checklist, enter only the observable outcome. For a scenario, complete all three
              fields.
            </p>
            {field('Given', 'given', !!row.when)}
            {field('When', 'when', !!row.given)}
            {field('Then · expected result', 'then', true)}
          </>
        )}
        {field('Private notes', 'notes')}
        {agreed.includes(row.status) && (
          <>
            {field('Agreement record (private)', 'record', true)}
            <label>
              <input
                required
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />{' '}
              I confirm this wording was explicitly agreed with the client.
            </label>
          </>
        )}
        <div className="br-row">
          <Btn
            primary
            type="submit"
            disabled={
              d.busy ||
              !row.requirement ||
              (owner && agreed.includes(row.status) && row.owner === 'Unassigned')
            }
          >
            Save item
          </Btn>
          <Btn onClick={close}>Cancel</Btn>
        </div>
      </form>
    </Box>
  )
}
export default function Planning({ desk: d, kind }: Props) {
  const [query, search] = useState('')
  const [needed, showMissing] = useState(false)
  const owner = kind === 'owners'
  const items = d.data.items.filter((i) => i.kind === kind)
  const [status, filter] = useState('All'),
    [role, assign] = useState('All'),
    [edit, select] = useState<string>(items.some((i) => i.id === d.target) ? d.target : '')
  const targets = d.data.facts.filter(eligible)
  const missing = targets.filter(
    (t) => !items.some((i) => i.requirement === t.id && ['agreed', 'reviewed'].includes(i.status)),
  )
  const visible = items.filter(
    (x) =>
      (!needed || x.missing) &&
      [x.name, x.description, x.resources, x.owner]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (status === 'All' || x.status === status) &&
      (role === 'All' || role === x.owner),
  )
  const [gaps, only] = useState(false)
  return (
    <>
      <Box>
        <div className="br-tools">
          <h3>
            {owner
              ? items.filter((i) => i.owner === 'Unassigned').length + ' unassigned'
              : targets.length - missing.length + ' / ' + targets.length + ' covered'}
          </h3>
          <Btn disabled={d.run.outdated || (!owner && !targets.length)} onClick={() => select('new')}>
            <Plus size={16} />
            {owner ? 'Add responsibility' : 'Add criterion'}
          </Btn>
        </div>
        <p>
          {owner
            ? 'Owners are proposals until you record explicit agreement. Missing resources feed timeline risk checks.'
            : 'Review each outcome for measurability. Only reviewed or agreed outcomes count towards coverage.'}{' '}
          Regenerate the project brief after changing agreements.
        </p>
        {!owner && (
          <>
            <label>
              <input type="checkbox" checked={gaps} onChange={(e) => only(e.target.checked)} /> Generate
              only where there is no active criterion
            </label>
            <details>
              <summary>Missing reviewed criteria · {missing.length}</summary>
              {missing.map((f) => (
                <p key={f.id}>{f.text}</p>
              ))}
            </details>
          </>
        )}
        <Generate
          kind={kind}
          desk={d}
          opts={{ missing_only: gaps }}
          label={owner ? 'Suggest owners' : 'Generate criteria'}
          disabled={!owner && !targets.length}
        />
        {d.run.brief?.needs_update && <Btn onClick={() => d.go('brief')}>Update project brief</Btn>}
      </Box>
      {edit && (
        <Edit
          key={edit}
          desk={d}
          kind={kind}
          old={items.find((i) => i.id === edit)}
          close={() => select('')}
        />
      )}
      {owner && items.length > 0 && (
        <div className="owners">
          {roles.map((r) => (
            <button key={r} aria-pressed={role === r} onClick={() => assign(role === r ? 'All' : r)}>
              {r}
              <strong>{items.filter((x) => x.owner === r).length}</strong>
            </button>
          ))}
          <button aria-pressed={needed} onClick={() => showMissing(!needed)}>
            Missing resources<strong>{items.filter((x) => x.missing).length}</strong>
          </button>
        </div>
      )}
      <div className="br-row">
        <label>
          Search {owner ? 'tasks' : 'criteria'}
          <input
            type="search"
            placeholder="Find an item…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Select
          label="Show status"
          values={['All', ...(owner ? ownerStates : testStates)]}
          value={status}
          change={filter}
        />
        {owner && (
          <Select label="Filter owner" values={['All', ...roles]} value={role} change={assign} />
        )}
      </div>
      <div className="sc-pair">
        {visible.map((i) => {
          const source = d.data.jobs.find((j) => j.id === i.source),
            f = d.data.facts.find((f) => f.id === i.requirement)
          return (
            <motion.div key={i.id} layout="position">
              <Box>
                <div className="br-tools">
                  <span className="technical">
                    {owner ? i.owner : i.priority} · {i.status}
                  </span>
                  {agreed.includes(i.status) && <CheckCircle2 size={20} />}
                </div>
                <h3>{i.name}</h3>
                <small>
                  {i.source
                    ? 'AI origin' + (source?.stale ? ' · check updated evidence' : '')
                    : 'Manual'}{' '}
                  · revision {i.revision}
                </small>
                <p>{i.description}</p>
                {owner ? (
                  <>
                    <b>
                      {i.missing ? 'Missing resource · ' : ''}
                      {i.resources}
                    </b>
                    <p>
                      {i.dependencies} {i.due && ' · Due ' + i.due}
                    </p>
                  </>
                ) : (
                  <dl className="criterion">
                    {Object.entries({ Given: i.given, When: i.when, Then: i.then }).map(
                      ([label, value]) =>
                        value && (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value.replace(new RegExp('^' + label + '(?: +|: *)', 'i'), '')}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                )}
                {i.deliverable && <small>Deliverable · {i.deliverable}</small>}
                <button className="text-link" onClick={() => d.go('requirements', i.requirement)}>
                  {f?.text} ↗
                </button>
                <Btn
                  disabled={d.run.outdated}
                  onClick={() => {
                    select(i.id)
                    document.querySelector('.sc')?.scrollIntoView()
                  }}
                >
                  Edit item
                </Btn>
              </Box>
            </motion.div>
          )
        })}
      </div>
      {!visible.length && <p>No matching items. Start with an AI suggestion or enter one yourself.</p>}
    </>
  )
}
