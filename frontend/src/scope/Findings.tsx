import { useState } from 'react'
import { motion } from 'motion/react'
import { type Idea, type Job, type Desk, roles, date } from './model'
import { Select, Btn, Box, Generate, Question } from './Common'
import { NewChange, Changes } from './Shield'
type Kind = 'hidden' | 'shield' | 'stress'
function Finding({ x, d, j, first }: { x: Idea; d: Desk; j: Job; first: boolean }) {
  const [owner, set] = useState(x.owner),
    [note, write] = useState(''),
    [rel, link] = useState(x.requirement_ids[0])
  const action = (action: string) =>
    d.send(
      '/jobs/' + j.id + '/review',
      {
        revision: j.revision,
        subject: x.id,
        action,
        owner: owner || 'Unassigned',
        requirement: rel || '',
        note,
      },
      'PATCH',
      'Review saved',
    )
  const locked = j.stale || d.run.outdated || d.busy
  const v = d.data.versions.find((v) => v.id === j.options.version)
  const message = j.options.message,
    start = message?.indexOf(x.excerpt)
  const q = j.links[x.id]
  return (
    <motion.details
      initial={{ opacity: 0.5 }}
      animate={{ opacity: 1 }}
      className="panel sc-idea"
      open={first}
    >
      <summary>
        <span className={'br-pill ' + (x.severity || x.priority)}>
          {x.coverage || x.classification || x.priority}
        </span>{' '}
        {x.name || x.excerpt}{' '}
        {j.kind !== 'shield' && (
          <small>
            {x.category} · {x.status}
          </small>
        )}
      </summary>
      <div className="sc-stack">
        {j.kind === 'shield' ? (
          <>
            <div className="compare-label">Incoming request</div>
            <blockquote>
              {message.slice(0, start)}
              <mark>{x.excerpt}</mark>
              {message.slice(start + x.excerpt.length)}
            </blockquote>
            <b>
              {j.options.approved ? 'Approved' : 'Draft'} baseline · v{j.options.number}
            </b>
            <p>{x.citation || 'No matching wording cited.'}</p>
            <p>{x.explanation}</p>
            <p>Possible impact · {x.impact}</p>
            <strong>{x.action}</strong>
            <Btn onClick={() => d.go('graph', 'change:' + x.excerpt)}>Model in Ripple Effect</Btn>
            {v && !locked && !d.data.changes.some((c) => c.subject === x.id) && (
              <NewChange desk={d} j={j} x={x} v={v} />
            )}
          </>
        ) : (
          <>
            <p>{x.description || x.condition}</p>
            <button className="text-link" onClick={() => d.go('requirements', x.requirement_ids[0])}>
              Related requirement · {x.related} ↗
            </button>
            {x.evidence.map((line, i) => (
              <blockquote key={i}>{line}</blockquote>
            ))}
            {x.quote && (
              <p>
                {x.section} · <mark>{x.quote}</mark>
              </p>
            )}
            <b>{x.relevance || x.weakness}</b>
            <p>Possible consequence · {x.consequence}</p>
            {j.kind === 'stress' ? (
              <>
                <p>Suggested mitigation · {x.mitigation}</p>
                {x.risk_id && (
                  <Btn onClick={() => d.go('time', x.risk_id)}>Time Machine · {x.risk_name}</Btn>
                )}
                <label>
                  Resolution note
                  <input value={note} onChange={(e) => write(e.target.value)} maxLength={1200} />
                </label>
                <div className="br-row">
                  <Btn disabled={locked} onClick={() => action('reviewed')}>
                    Mark reviewed
                  </Btn>
                  <Btn disabled={locked || !note.trim()} onClick={() => action('mitigated')}>
                    Mark mitigated
                  </Btn>
                  <Btn disabled={locked} onClick={() => action('open')}>
                    Reopen
                  </Btn>
                </div>
                {x.note && <p>{x.note}</p>}
              </>
            ) : (
              <>
                <div className="br-row">
                  <Btn
                    disabled={locked || x.status === 'proposed'}
                    primary
                    onClick={() => action('proposed')}
                  >
                    {x.status === 'proposed' ? 'Proposal saved' : 'Accept as proposal'}
                  </Btn>
                  <Btn disabled={locked} onClick={() => action('rejected')}>
                    Reject
                  </Btn>
                  <Btn disabled={locked || !!x.graph} onClick={() => action('graph')}>
                    {x.graph ? 'Added to graph' : 'Add to graph'}
                  </Btn>
                </div>
                <div className="br-row">
                  <Select label="Proposed owner" value={owner} values={roles} change={set} />
                  {x.plan_id ? (
                    <Btn onClick={() => d.go('owners', x.plan_id)}>Review assignment</Btn>
                  ) : (
                    <Btn disabled={locked} onClick={() => action('assign')}>
                      Assign task
                    </Btn>
                  )}
                </div>
                {!x.plan_id && !x.graph && (
                  <div className="br-row">
                    <label>
                      Link requirement
                      <select value={rel} onChange={(e) => link(e.target.value)}>
                        {d.data.facts
                          .filter((f) => f.category !== 'suggested')
                          .map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.text}
                            </option>
                          ))}
                      </select>
                    </label>
                    <Btn
                      disabled={locked || rel === x.requirement_ids[0]}
                      onClick={() => action('relink')}
                    >
                      Relink
                    </Btn>
                  </div>
                )}
              </>
            )}
          </>
        )}
        <strong>{x.question}</strong>
        {(!locked || q) && <Question desk={d} id={q} click={() => action('question')} />}
      </div>
    </motion.details>
  )
}
export default function Findings({ desk: d, kind }: { desk: Desk; kind: Kind }) {
  const { versions, baseline } = d.data
  const [msg, type] = useState(''),
    [id, pick] = useState(''),
    [cat, set] = useState('All'),
    [priority, filter] = useState('All'),
    [past, history] = useState('')
  const target = baseline || id || versions[0]?.id
  const jobs = d.data.jobs.filter((j) => j.kind === kind && j.status === 'completed')
  const j = jobs.find((j) => j.id === past) || jobs[0],
    items = j?.result.items || []
  const visible = items.filter(
    (x) =>
      (cat === 'All' || cat === (x.category || x.classification)) &&
      (priority === 'All' || x.priority === priority || x.coverage === priority),
  )
  const shield = kind === 'shield',
    hidden = kind === 'hidden'
  return (
    <>
      <Box>
        {shield ? (
          versions.length ? (
            <>
              <label>
                {baseline ? 'Approved baseline' : 'Draft comparison · no locked version yet'}
                <select value={target} disabled={!!baseline} onChange={(e) => pick(e.target.value)}>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.number} · {v.reason}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                New client message
                <textarea
                  rows={4}
                  value={msg}
                  maxLength={5000}
                  onChange={(e) => type(e.target.value)}
                  placeholder="Paste the new request exactly as received…"
                />
              </label>
            </>
          ) : (
            <Btn onClick={() => d.go('versions')}>Save a ScopeDNA version first</Btn>
          )
        ) : (
          <p>
            {hidden
              ? 'Identify overlooked work. Accepted proposals still need a client decision in the interview.'
              : 'Test the brief against hypothetical scenarios. Coverage describes the wording, without guaranteeing reliability.'}
          </p>
        )}
        {kind === 'stress' && d.run.brief?.needs_update && (
          <Btn onClick={() => d.go('brief')}>Regenerate the brief first</Btn>
        )}
        <Generate
          desk={{
            ...d,
            ask: (...a) => {
              history('')
              filter('All')
              set('All')
              d.ask(...a)
            },
          }}
          kind={kind}
          disabled={shield ? !target || !msg.trim() : kind === 'stress' && d.run.brief?.needs_update}
          opts={shield ? { version_id: target, request: msg } : {}}
          label={shield ? 'Analyse request' : hidden ? 'Scan for hidden work' : 'Run stress test'}
        />
        {jobs.length > 1 && (
          <label>
            Analysis history
            <select
              value={j.id}
              onChange={(e) => {
                history(e.target.value)
                set('All')
                filter('All')
              }}
            >
              {jobs.map((a) => (
                <option value={a.id} key={a.id}>
                  {date(a.created_at)} · {a.stale ? 'outdated' : 'current'}
                </option>
              ))}
            </select>
          </label>
        )}
      </Box>
      {j && (
        <>
          <div className="br-tools">
            <div>
              <span className="technical">
                AI suggestions · {j.stale ? 'Outdated' : 'Review required'}
              </span>
              <h3>
                {hidden
                  ? items.filter((x) => x.status === 'proposed').length +
                    ' proposed · ' +
                    items.filter((x) => x.status === 'open').length +
                    ' open'
                  : shield
                    ? items.length + ' comparisons'
                    : items.filter((x) => x.coverage === 'addressed').length +
                      ' / ' +
                      items.length +
                      ' addressed'}
              </h3>
            </div>
            <div className="br-row">
              <Select
                label={shield ? 'Classification' : 'Category'}
                value={cat}
                values={['All', ...items.map((i) => i.category || i.classification)]}
                change={set}
              />
              {!shield && (
                <Select
                  label={hidden ? 'Priority' : 'Coverage'}
                  value={priority}
                  values={['All', ...items.map((i) => i.priority || i.coverage)]}
                  change={filter}
                />
              )}
            </div>
          </div>
          {visible.map((x, i) => (
            <Finding key={x.id} x={x} j={j} first={d.target ? d.target === x.id : i === 0} d={d} />
          ))}
          {!visible.length && <p>No matching findings.</p>}
        </>
      )}
      {shield && <Changes desk={d} />}
    </>
  )
}
