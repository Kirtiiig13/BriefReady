import { useState, useRef, useEffect, useContext } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  ScanSearch,
  ClipboardCheck,
  ShieldCheck,
  Users,
  GitBranch,
  GalleryHorizontalEnd,
  Clock3,
  FileCheck2,
  Waypoints,
  LockKeyhole,
  Activity,
  Layers,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Modal, Toast } from '../components/UI'
import { api, message, preflight } from '../services/client'
import type { Analysis } from '../types/preflight'
import type { Summary } from '../intelligence/model'
import { titles, url, waiting, type Board, type Desk, type Tab, type Tool, type Result } from './model'
import Ready, { Gauge } from './Ready'
import Planning from './Planning'
import Findings from './Findings'
import Versions from './Versions'
import { Btn } from './Common'
import '../styles/scope.css'
type Props = {
  run: Analysis
  list: Summary[]
  replace: (a: Analysis) => void
  out: (key: string, id: string) => void
  sync: () => void
  panel: Tab
  select: (x: Tab) => void
}
function Hub({ desk: d }: { desk: Desk }) {
  const [index, pick] = useState(0)
  const { readiness: r, versions, baseline, items, facts, jobs, changes } = d.data
  const stats = (kind: string) => {
    const s = d.list.find((x) => x.kind === kind && x.status === 'completed')
    return !s ? 'Available' : s.stale ? 'Outdated · open' : (s.counts.pending || 0) + ' pending'
  }
  const findings = (kind: string) => {
    const s = jobs.find((x) => x.kind === kind)
    return !s
      ? 'Available'
      : s.stale
        ? 'Outdated · open'
        : s.status !== 'completed'
          ? s.status
          : (s.result.items || []).filter((x) => x.status === 'open').length + ' open'
  }
  const groups = ['Understand', 'Anticipate', 'Prepare', 'Agree & manage']
  const tools = [
    [
      [
        'requirements',
        'Core requirements',
        Layers,
        facts.filter((f) => f.category === 'confirmed').length + ' confirmed',
      ],
      ['hidden', titles.hidden, ScanSearch, findings('hidden')],
      ['dual', 'Dual Perspective AI', GalleryHorizontalEnd, stats('dual')],
    ],
    [
      ['time', 'Project Time Machine', Clock3, stats('time')],
      ['stress', titles.stress, Activity, findings('stress')],
      ['graph', 'Requirement Ripple Effect', Waypoints, stats('graph')],
    ],
    [
      [
        'owners',
        titles.owners,
        Users,
        items.filter((i) => i.kind === 'owners' && i.owner === 'Unassigned').length + ' unassigned',
      ],
      [
        'criteria',
        titles.criteria,
        ClipboardCheck,
        items.filter((i) => i.kind === 'criteria' && ['agreed', 'reviewed'].includes(i.status)).length +
          ' reviewed',
      ],
      ['readiness', titles.readiness, FileCheck2, r.score + ' / 100'],
    ],
    [
      ['versions', titles.versions, GitBranch, versions.length + ' versions'],
      ['lock', titles.lock, LockKeyhole, versions[0]?.status || 'No baseline'],
      ['shield', titles.shield, ShieldCheck, changes.filter((c) => c.next.length).length + ' pending'],
    ],
  ] as const
  const next = r.tips[0],
    v = versions.find((x) => x.id === baseline)
  return (
    <>
      <div className="sc-hero">
        <button onClick={() => d.go('readiness')} className="sc-score">
          <Gauge score={r.score} />
          <span>
            <small>DealReady {r.provisional ? '· provisional' : ''}</small>
            <strong>{r.level}</strong>
            <span>View breakdown ↗</span>
          </span>
        </button>
        <div className="sc-action">
          <div className="br-tools">
            <small>{r.blockers} critical blockers</small>
            <button onClick={() => d.go('lock')}>
              <LockKeyhole size={13} /> {v ? 'Baseline v' + v.number : 'No approved scope'}
            </button>
          </div>
          <button className="sc-next" onClick={() => d.go(next?.target || 'versions', next?.id)}>
            <span>
              <small>Next decision</small>
              {next?.text || 'Review a scope version'}
            </span>
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
      <div className="sc-groups">
        {groups.map((name, i) => (
          <button key={name} aria-pressed={index === i} onClick={() => pick(i)}>
            <small>0{i + 1}</small>
            {name}
          </button>
        ))}
      </div>
      <p className="stage-intro">
        {
          [
            'Trace the request to its sources and clarify different interpretations.',
            'Explore possible risks and follow connections before changing scope.',
            'Assign work, define measurable outcomes and check readiness.',
            'Freeze a version, collect approvals and compare later requests.',
          ][index]
        }
      </p>
      <div className="sc-cards" key={index}>
        {tools[index].map(([k, title, Icon, count], i) => (
          <motion.button
            key={k}
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.04 }}
            onClick={() => d.go(k)}
          >
            <Icon />
            <span>
              <strong>{title}</strong>
              <small>{count}</small>
            </span>
            <ArrowUpRight size={15} />
          </motion.button>
        ))}
      </div>
    </>
  )
}
export default function Command({ run, list, replace, out, sync, panel, select }: Props) {
  const [data, update] = useState<Board>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [target, focus] = useState(''),
    [modal, consent] = useState<{ kind: Tool; opts: object }>(),
    [cycle, tick] = useState(0)
  const toast = useContext(Toast),
    top = useRef<HTMLDivElement>(null),
    counter = useRef(0)
  const path = url(run)
  const refresh = () => tick((n) => n + 1)
  const last = list.map((i) => i.revision + ':' + i.status).join()
  useEffect(() => {
    let active = true,
      t: number
    async function poll() {
      const id = ++counter.current
      try {
        const b = await api<Board>(path)
        if (!active || id !== counter.current) return
        update(b)
        if (b.jobs.some(waiting)) t = window.setTimeout(poll, 750)
      } catch (e) {
        if (active) fail(message(e))
      }
    }
    void poll()
    return () => {
      active = false
      clearTimeout(t)
    }
  }, [cycle, path, last, run.sequence])
  function go(k: string, id = '') {
    fail('')
    if (k && !(k in titles)) {
      out(k, id)
      return
    }
    focus(id)
    select(k as Tab)
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true })
      top.current?.scrollIntoView({ block: 'start' })
    })
  }
  const send: Desk['send'] = async (part, body, method = 'POST', notice = 'Saved') => {
    if (busy) return
    wait(true)
    fail('')
    try {
      const result = await api<Result>(path + part, method, { sequence: run.sequence, ...body })
      const [a, b] = await Promise.all([preflight.detail(run.project_id, run.id), api<Board>(path)])
      replace(a)
      update(b)
      sync()
      refresh()
      toast(notice)
      return result
    } catch (e) {
      fail(message(e))
      top.current?.scrollIntoView()
      refresh()
    } finally {
      wait(false)
    }
  }
  const d = data
    ? {
        data,
        run,
        busy,
        list,
        go,
        send,
        ask: (kind: Tool, opts: object = {}) => consent({ kind, opts }),
        target,
        refresh,
      }
    : undefined
  return (
    <div className="sc" ref={top} tabIndex={-1}>
      {panel && (
        <div className="br-tools">
          <Btn onClick={() => go('')}>
            <ArrowLeft size={16} />
            All tools
          </Btn>
          <h2>{titles[panel]}</h2>
          <Btn onClick={refresh}>
            <RefreshCw size={15} />
            Refresh
          </Btn>
        </div>
      )}
      {error && (
        <div className="notice" role="alert">
          {error}{' '}
          <button
            onClick={() => {
              fail('')
              refresh()
            }}
          >
            Retry
          </button>
        </div>
      )}
      {!d && !error && <span role="status">Opening scope records…</span>}
      {busy && (
        <div role="status" className="sc-busy">
          <LoaderCircle size={16} className="animate-spin" /> Updating…
        </div>
      )}
      {d && (
        <motion.div
          className="sc-stack"
          key={panel + target}
          initial={{ opacity: 0.65 }}
          animate={{ opacity: 1 }}
        >
          {!panel && <Hub desk={d} />}
          {panel === 'readiness' && <Ready desk={d} />}
          {(panel === 'owners' || panel === 'criteria') && <Planning desk={d} kind={panel} />}
          {(panel === 'hidden' || panel === 'shield' || panel === 'stress') && (
            <Findings desk={d} kind={panel} />
          )}
          {(panel === 'lock' || panel === 'versions') && <Versions desk={d} lock={panel === 'lock'} />}
        </motion.div>
      )}
      {modal && (
        <Modal title={titles[modal.kind]} onClose={() => consent(undefined)}>
          <p>
            {modal.kind === 'shield'
              ? 'Send this message and the frozen client-facing scope'
              : 'Send the project request, evidence, interview and relevant assessment or brief details'}{' '}
            to {run.provider}. Remove secrets first. Results are suggestions for review.
          </p>
          <div className="br-row mt-5">
            <Btn onClick={() => consent(undefined)}>Cancel</Btn>
            <Btn
              primary
              onClick={() => {
                consent(undefined)
                void send(
                  '/jobs',
                  { ...modal.opts, kind: modal.kind, consent: true },
                  'POST',
                  'Request submitted',
                )
              }}
            >
              Continue with AI
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
