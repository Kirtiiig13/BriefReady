import { useContext, useEffect, useRef, useState, lazy, Suspense } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  GitFork,
  LoaderCircle,
  PanelsTopLeft,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Action, Modal, SwitchView, Toast } from '../components/UI'
import { message, preflight } from '../services/client'
import type { Analysis } from '../types/preflight'
import {
  active,
  primary,
  names,
  stages,
  when,
  intel,
  type Study,
  type Summary,
  type Kind,
  type Simulation,
  type Desk,
} from './model'
import { TimeMachine, Perspectives } from './Scenarios'
import '../styles/intelligence.css'
import Command from '../scope/Command'
import { titles, type Tab } from '../scope/model'
const Ripple = lazy(() => import('./Ripple'))
const icons = { time: Clock3, dual: PanelsTopLeft, graph: GitFork }
const hints = {
  time: 'Trace an uncertainty from discovery to handover.',
  dual: 'Compare possible readings of the same requirement.',
  graph: 'Map dependencies and test a change before committing.',
}
const phase: Record<string, string> = {
  queued: 'In queue',
  reading: 'Checking evidence',
  analysing: 'Analysing with AI',
  validating: 'Checking references',
  saving: 'Saving findings',
}
const tools = [...primary, 'simulation'] as const
type Launch = { kind: Kind | 'all'; simulation?: Simulation; regenerate: boolean }
type Props = {
  initial: string
  navigateTo: (tab: number, id: string) => void
  run: Analysis
  interview: (id: string) => void
  replace: (v: Analysis) => void
  dirty: (v: boolean) => void
}

function Diagram({ kind }: { kind: (typeof primary)[number] }) {
  const reduce = useReducedMotion()
  const motionLine = {
    initial: { pathLength: reduce ? 1 : 0 },
    animate: { pathLength: 1 },
    transition: { duration: reduce ? 0 : 1.1 },
  }
  return (
    <svg className={'br-map ' + kind} viewBox="0 0 300 118" aria-hidden="true" fill="none">
      <defs>
        <pattern id={'grid' + kind} x="8" y="5" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1" fill="currentColor" opacity=".19" />
        </pattern>
      </defs>
      <rect width="300" height="118" fill={'url(#grid' + kind + ')'} />
      {kind === 'time' ? (
        <>
          <motion.path {...motionLine} d="M18 62H282" stroke="currentColor" strokeWidth="2" />
          {[44, 96, 149, 202, 255].map((x, i) => (
            <g key={x}>
              <path
                d={'M' + x + ' 62v' + (i % 2 ? 26 : -27)}
                stroke="currentColor"
                strokeDasharray="3 3"
              />
              <rect
                x={x - 15}
                y={i % 2 ? 85 : 19}
                width="30"
                height="14"
                rx="5"
                fill={i === 2 ? '#d6ff62' : 'currentColor'}
                stroke="currentColor"
              />
              <circle
                cx={x}
                cy="62"
                r={i === 2 ? 9 : 6}
                strokeWidth="2"
                stroke="currentColor"
                fill={i === 2 ? '#d6ff62' : 'white'}
              />
            </g>
          ))}
        </>
      ) : kind === 'dual' ? (
        <>
          {[0, 1].map((i) => (
            <g key={i} transform={i ? 'translate(300 0) scale(-1 1)' : ''}>
              <rect
                x="29"
                y="22"
                width="78"
                height="76"
                rx="12"
                fill="var(--paper)"
                stroke="currentColor"
                strokeWidth="2"
              />
              {[41, 60, 79].map((y, j) => (
                <g key={y}>
                  <path
                    d={'M45 ' + y + 'h' + (38 + j * 4)}
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    opacity={1 - j * 0.25}
                  />
                  <motion.path
                    {...motionLine}
                    d={'M107 ' + y + ' C126 ' + y + ' 130 60 150 60'}
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />
                </g>
              ))}
            </g>
          ))}
          <path d="M150 46l14 14-14 14-14-14z" fill="#d6ff62" stroke="currentColor" strokeWidth="2" />
        </>
      ) : (
        <>
          {[25, 43, 57].map((r) => (
            <circle key={r} cx="140" cy="59" r={r} stroke="currentColor" opacity=".26" />
          ))}
          {[
            [39, 29],
            [53, 90],
            [222, 28],
            [255, 73],
            [206, 97],
          ].map(([x, y], i) => (
            <g key={i}>
              <motion.path
                {...motionLine}
                d={'M140 59Q' + (x + 140) / 2 + ' ' + y + ' ' + x + ' ' + y}
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <circle
                cx={x}
                cy={y}
                r={i % 2 ? 8 : 6}
                stroke="currentColor"
                fill="var(--paper)"
                strokeWidth="2"
              />
            </g>
          ))}
          <circle cx="140" cy="59" r="13" fill="#d6ff62" stroke="currentColor" strokeWidth="3" />
        </>
      )}
    </svg>
  )
}

export default function Centre({ initial, run, interview, replace, dirty, navigateTo }: Props) {
  const [panel, panelTo] = useState<Tab>(Object.hasOwn(titles, initial) ? (initial as Tab) : ''),
    [target, aim] = useState('')
  const [list, setList] = useState<Summary[]>(),
    [id, select] = useState(''),
    [detail, setDetail] = useState<Study>(),
    [busy, wait] = useState(false),
    [problem, fail] = useState(''),
    [reload, tick] = useState(0),
    [consent, ask] = useState<Launch>(),
    [stageList, configure] = useState(stages.join(', ')),
    [pending, filter] = useState(false)
  const nav = useNavigate(),
    toast = useContext(Toast),
    top = useRef<HTMLDivElement>(null),
    reduce = useReducedMotion()
  const requested = useRef(initial)
  useEffect(() => {
    if (!list || !requested.current) return
    const kind = requested.current
    requested.current = ''
    if (!['time', 'dual', 'graph'].includes(kind)) return
    const row = list.find((r) => r.kind === kind && r.status === 'completed')
    if (row) select(row.id)
    else document.getElementById('tool-' + kind)?.scrollIntoView({ block: 'center' })
  }, [list])
  const cycle = useRef(0)
  useEffect(() => {
    const refresh = () => tick((x) => x + 1)
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  const current = list?.find((x) => x.id === id)
  const s =
    detail?.id === id && detail.revision === current?.revision && detail.stale === current.stale
      ? detail
      : undefined
  function open(next: string, only = false) {
    if (!next) {
      aim('')
      panelTo('')
    }
    select(next)
    filter(only)
    fail('')
    dirty(false)
    top.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'instant' : 'smooth' })
  }
  useEffect(() => {
    let t: number
    const key = ++cycle.current
    const poll = async () => {
      try {
        const items = await intel<Summary[]>(run)
        if (key !== cycle.current) return
        setList(items)
        if (items.some(active)) t = window.setTimeout(poll, 900)
      } catch (e) {
        if (cycle.current === key) fail(message(e))
      }
    }
    void poll()
    return () => {
      window.clearTimeout(t)
      cycle.current++
    }
  }, [run.id, reload])
  useEffect(() => {
    let live = true
    if (current?.status === 'completed' && (!s || current.stale !== s.stale)) {
      intel<Study>(run, '/' + current.id)
        .then((d) => {
          if (live) setDetail(d)
        })
        .catch((e) => {
          if (live) fail(message(e))
        })
    }
    return () => {
      live = false
    }
  }, [id, current?.revision, current?.stale, reload])
  async function work(fn: () => Promise<void>) {
    if (busy) return false
    wait(true)
    fail('')
    try {
      await fn()
      return true
    } catch (e) {
      fail(message(e))
      top.current?.scrollIntoView({ block: 'start' })
      return false
    } finally {
      wait(false)
      tick((x) => x + 1)
    }
  }
  const act: Desk['act'] = (op, data = {}) =>
    work(async () => {
      if (!s) return
      const path = '/' + s.id + '/' + op,
        payload = { revision: s.revision, ...data }
      if (op === 'question') {
        const out = await intel<{ question_id: string; reused: boolean }>(run, path, 'POST', payload)
        replace(await preflight.detail(run.project_id, run.id))
        toast(out.reused ? 'Opened matching interview question' : 'Question added to interview')
        interview(out.question_id)
      } else if (op === 'agreement') {
        const result = await intel<Analysis>(run, path, 'POST', payload)
        replace(result)
        toast('Client decision recorded in Interview')
      } else if (op === 'apply') {
        await intel(run, path, 'POST', payload)
        toast('New request saved. Run a fresh analysis.')
        nav('/app/projects/' + run.project_id)
      } else if (op === 'discard') {
        await intel(run, path, 'POST', payload)
        open('')
        toast('Simulation discarded')
      } else {
        const d = await intel<Study>(run, path, op === 'review' ? 'PATCH' : 'POST', payload)
        setList((old) => old?.map((x) => (x.id === d.id ? d : x)))
        setDetail(d)
        toast(op === 'save' ? 'Simulation saved' : 'Review saved')
      }
    })
  const launch: Desk['launch'] = (kind, simulation, regenerate = false) => {
    if (kind === 'time' || kind === 'all')
      configure((s?.options.stages ?? saved('time')[0]?.stages ?? stages).join(', '))
    ask({ kind, simulation, regenerate })
  }
  const retrySimulation = (job: Summary) =>
    work(async () => {
      const previous = await intel<Study>(run, '/' + job.id)
      if (
        previous.kind !== 'simulation' ||
        previous.status !== 'failed' ||
        previous.stale ||
        !previous.options.simulation
      ) {
        throw new Error('Open the current dependency map and start a new simulation.')
      }
      // Opens the consent dialog. Only Continue with AI can send the request.
      launch('simulation', previous.options.simulation)
    })
  function start() {
    if (!consent) return
    const body = {
      ...consent,
      consent: true,
      stages: stageList
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    }
    if (consent.kind !== 'time' && consent.kind !== 'all') body.stages = stages
    ask(undefined)
    void work(async () => {
      const jobs = await intel<Summary[]>(run, '', 'POST', body)
      setList((old) => [...jobs, ...(old || []).filter((i) => !jobs.some((x) => x.id === i.id))])
      open(body.kind === 'all' ? '' : jobs[0].id)
      toast(jobs.some(active) ? 'Analysis queued' : 'Reopened saved results')
    })
  }
  const cancel = (job: Summary) =>
    work(async () => {
      await intel(run, '/' + job.id + '/cancel', 'POST')
      toast('Cancellation checked')
    })
  const jobs = list?.filter(active) || []
  const saved = (k: Kind) => list?.filter((i) => i.kind === k && i.status === 'completed') || []
  const latest = (k: Kind) => list?.find((i) => i.kind === k)
  const desk = s
    ? { target, run, s, act, launch, busy, locked: run.outdated || s.stale, open, interview, pending }
    : undefined
  return (
    <div className="br" ref={top}>
      {problem && (
        <div className="notice" role="alert">
          {problem}{' '}
          <button
            onClick={() => {
              fail('')
              tick((x) => x + 1)
            }}
          >
            Refresh
          </button>
          <Link to="/app/settings">AI settings</Link>
        </div>
      )}
      {!list && !problem && (
        <p role="status">
          <LoaderCircle className="animate-spin" /> Opening saved results…
        </p>
      )}
      {id ? (
        <div className="br-tools">
          <button className="text-link" onClick={() => open('')}>
            <ArrowLeft size={16} /> Intelligence centre
          </button>
          <select aria-label="Saved analyses" value={id} onChange={(e) => open(e.target.value)}>
            {tools.map((k) => (
              <optgroup key={k} label={names[k]}>
                {list
                  ?.filter((i) => i.kind === k)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.label.slice(0, 25) || names[i.kind]} · {when(i.created_at)} ·{' '}
                      {i.stale ? 'outdated' : i.status}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
      ) : null}
      {list && !id && (
        <>
          {!panel && (
            <div className="br-head">
              <div>
                <div className="technical">Project Intelligence / v{run.project_version}</div>
                <h2>Explore the scope.</h2>
                <p>Plan the work, agree on a baseline and review incoming changes.</p>
              </div>
              {!run.outdated && (
                <Action onClick={() => launch('all')} disabled={busy || !!jobs.length}>
                  <Sparkles size={17} /> Run all tools
                </Action>
              )}
            </div>
          )}
          <Command
            run={run}
            list={list}
            replace={replace}
            sync={() => tick((x) => x + 1)}
            panel={panel}
            select={panelTo}
            out={(k, key) => {
              if (k === 'requirements' || k === 'brief' || k === 'interview') {
                navigateTo(k === 'brief' ? 3 : k === 'interview' ? 2 : 1, key)
                return
              }
              const kind = k as Kind
              const record = kind === 'simulation' ? list.find((i) => i.id === key) : saved(kind)[0]
              aim(key)
              if (record) open(record.id)
              else {
                panelTo('')
                launch(kind)
                top.current?.scrollIntoView()
              }
            }}
          />
          {!panel && (
            <>
              <div className="technical mt-8 mb-3">Risk, expectations & dependencies</div>
              <div className="br-grid">
                {primary.map((k, i) => {
                  const job = latest(k),
                    last = saved(k)[0],
                    Icon = icons[k],
                    c = last?.counts,
                    num = c?.pending || 0
                  return (
                    <motion.section
                      id={'tool-' + k}
                      className="panel br-card"
                      key={k}
                      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: reduce ? 0 : i * 0.07 }}
                    >
                      <div className="br-tools">
                        <span className="technical">
                          0{i + 1} / {['Risks', 'Alignment', 'Impact'][i]}
                        </span>
                        <span className={'br-pill ' + (job?.stale ? 'high' : '')}>
                          {job?.stale ? 'Outdated' : job?.status || 'Not run'}
                        </span>
                      </div>
                      <Diagram kind={k} />
                      <h3>
                        <Icon size={20} />
                        {names[k]}
                      </h3>
                      <p>{hints[k]}</p>
                      {last && (
                        <div className="br-data">
                          {k === 'graph' ? (
                            <>
                              <strong>
                                {c?.nodes} nodes · {c?.edges} links
                              </strong>
                              <small>
                                {saved('simulation').filter((x) => x.saved).length} saved simulations ·{' '}
                                {latest('simulation')?.stale
                                  ? 'outdated'
                                  : latest('simulation')?.status || 'no simulations'}
                              </small>
                            </>
                          ) : (
                            <>
                              <strong>
                                {c?.total} {k === 'time' ? 'risks' : 'gaps'} · {num} unresolved
                              </strong>
                              <small>
                                {last.highest
                                  ? 'Highest open severity · ' + last.highest
                                  : 'No unresolved findings'}
                              </small>
                            </>
                          )}
                        </div>
                      )}
                      <div className="br-row">
                        {last && (
                          <button className="br-button" onClick={() => open(last.id)}>
                            Open results <ArrowUpRight size={15} />
                          </button>
                        )}
                        {!run.outdated && (
                          <button
                            className={last ? 'text-link' : 'br-button'}
                            disabled={busy || (!!job && active(job))}
                            onClick={() => launch(k, undefined, !!last)}
                          >
                            {last ? 'Reassess' : 'Run analysis'}
                          </button>
                        )}
                      </div>
                      {num > 0 && last && (
                        <button className="text-link" onClick={() => open(last.id, true)}>
                          Review {num} pending
                        </button>
                      )}
                    </motion.section>
                  )
                })}
              </div>
              <p className="br-fine">
                Run all tools covers the three analyses above and reuses current results. Only your
                recorded client decisions can update the brief.
              </p>
            </>
          )}
        </>
      )}
      {jobs
        .filter((j) => !id || j.id === id)
        .map((j) => (
          <div className="panel br-progress" role="status" key={j.id}>
            <LoaderCircle className="animate-spin" />
            <div>
              <b>{names[j.kind]}</b>
              <p>{phase[j.status]}…</p>
              <progress max={5} value={Object.keys(phase).indexOf(j.status) + 1} />
            </div>
            <button className="text-link" disabled={busy} onClick={() => cancel(j)}>
              Cancel
            </button>
          </div>
        ))}
      {list
        ?.filter((j) => j.error && (id === j.id || (!id && latest(j.kind)?.id === j.id)))
        .map((j) => (
          <div role="status" className="notice" key={j.id}>
            <TriangleAlert size={16} />
            {names[j.kind]} · {j.error}
            {!run.outdated && j.kind !== 'simulation' && (
              <button onClick={() => launch(j.kind)}>Retry</button>
            )}
            {!run.outdated &&
              j.kind === 'simulation' &&
              j.status === 'failed' &&
              (j.stale ? (
                <span> The source changed. Start a new simulation from the latest graph.</span>
              ) : (
                <button
                  disabled={busy || jobs.some((x) => x.kind === 'simulation')}
                  onClick={() => retrySimulation(j)}
                >
                  Retry simulation
                </button>
              ))}
          </div>
        ))}
      {list && !id && !panel && list.length > 0 && (
        <section className="panel br-history">
          <h3>Run history</h3>
          {list.map((j) => (
            <button key={j.id} onClick={() => open(j.id)}>
              <div>
                <strong>{names[j.kind]}</strong>
                <small>
                  {j.label.slice(0, 80) || j.model} · {when(j.created_at)}
                </small>
              </div>
              <span>
                {j.stale ? 'Outdated' : j.status}
                {j.kind === 'simulation' &&
                  j.status === 'completed' &&
                  (j.saved ? ' · saved' : ' · draft')}
              </span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </section>
      )}
      {current?.status === 'outdated' && !current.error && (
        <p className="notice">Source changed while processing. Reassess from the centre.</p>
      )}
      {current?.status === 'completed' && !s && !problem && <p role="status">Loading evidence…</p>}
      {s && desk && (
        <SwitchView id={s.id}>
          <div className="br-head">
            <div>
              <div className="technical">
                {when(s.created_at)} · {s.model} · {s.saved ? 'Saved' : 'Draft'}
              </div>
              <h2>{names[s.kind]}</h2>
            </div>
            {!run.outdated && s.kind !== 'simulation' && (
              <Action
                variant="outline"
                disabled={busy || jobs.some((i) => i.kind === s.kind)}
                onClick={() => launch(s.kind, undefined, true)}
              >
                <RefreshCw size={15} /> {s.stale ? 'Reassess' : 'Regenerate'}
              </Action>
            )}
          </div>
          {s.stale && (
            <div className="notice">
              <TriangleAlert size={17} /> Outdated snapshot. Answers, the project or a related analysis
              changed. Earlier decisions stay visible.
              {s.kind === 'simulation' && saved('graph')[0] && (
                <button onClick={() => open(saved('graph')[0].id)}>Open latest graph</button>
              )}
            </div>
          )}
          {pending && (
            <div className="notice">
              Pending items only <button onClick={() => filter(false)}>Show all</button>
            </div>
          )}
          {s.kind === 'time' ? (
            <TimeMachine {...desk} />
          ) : s.kind === 'dual' ? (
            <Perspectives {...desk} />
          ) : (
            <Suspense fallback={<p>Opening graph…</p>}>
              <Ripple {...desk} />
            </Suspense>
          )}
          {s.events.length > 0 && (
            <details className="panel br-log">
              <summary>Review history · {s.events.length}</summary>
              {s.events.map((e, i) => (
                <div key={i}>
                  <Check size={14} /> <strong>{e.action}</strong> · {when(e.created_at)}
                  <p>{e.note}</p>
                </div>
              ))}
            </details>
          )}
        </SwitchView>
      )}
      {consent && (
        <Modal
          title={consent.kind === 'all' ? 'Run all three tools?' : 'Run ' + names[consent.kind] + '?'}
          onClose={() => ask(undefined)}
        >
          {consent.simulation && (
            <div style={{ overflowWrap: 'anywhere', maxHeight: '28dvh', overflowY: 'auto' }}>
              <strong>Proposed change</strong>
              <p>{consent.simulation.description}</p>
              <small>
                {[
                  consent.simulation.estimate.hours != null
                    ? consent.simulation.estimate.hours + ' hours'
                    : '',
                  consent.simulation.estimate.tasks?.length
                    ? consent.simulation.estimate.tasks.length + ' task ranges'
                    : '',
                  consent.simulation.estimate.rate != null
                    ? consent.simulation.estimate.currency +
                      ' ' +
                      consent.simulation.estimate.rate +
                      ' / hour'
                    : '',
                  consent.simulation.estimate.capacity
                    ? consent.simulation.estimate.capacity + ' hours / day'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
          )}
          <p>
            This shares your request, findings, pending details and interview answers including notes
            with {run.provider} or the currently configured provider.{' '}
            {consent.simulation
              ? 'It also shares the proposed change and dependencies. Rates and hour estimates stay local.'
              : ''}{' '}
            {consent.kind === 'all' ? 'Up to three analyses will run in order.' : ''} Provider credits
            may be used.
          </p>
          {(consent.kind === 'time' || consent.kind === 'all') && (
            <label className="field mt-4">
              Timeline stages
              <input value={stageList} onChange={(e) => configure(e.target.value)} />
              <small>Enter 2–12 unique stages separated by commas, in project order.</small>
            </label>
          )}
          <div className="actions">
            <Action variant="outline" onClick={() => ask(undefined)}>
              Cancel
            </Action>
            <Action onClick={start} disabled={busy}>
              Continue with AI
            </Action>
          </div>
        </Modal>
      )}
    </div>
  )
}
