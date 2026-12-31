import { titles } from '../scope/model'
import { lazy, Suspense, useState, useEffect, useContext, useRef } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  History,
  LoaderCircle,
  ScanLine,
  TriangleAlert,
} from 'lucide-react'
import { Action, SwitchView, Toast } from '../components/UI'
import { ErrorState, Skeleton } from '../components/WorkspaceUI'
import { preflight, message, projects } from '../services/client'
import { route, stages, running, type Analysis, type Category, type Run } from '../types/preflight'
import { Intelligence, Overview } from '../components/Intelligence'
import Interview from '../components/Interview'
import DocumentEditor from '../components/DocumentEditor'
import '../styles/preflight.css'

const Centre = lazy(() => import('../intelligence/Centre'))
const names = [
  'Queued',
  'Reading request',
  'Extracting requirements',
  'Classifying findings',
  'Validating evidence',
  'Generating questions',
  'Preparing brief',
]
const sections = ['Overview', 'Requirements', 'Interview', 'Project brief', 'Project Intelligence']

function Processing({ run, cancel, busy }: { run: Analysis; cancel: () => void; busy: boolean }) {
  const active = stages.findIndex((s) => s === run.status)
  return (
    <section className="panel process">
      <div className="scan-art" aria-hidden="true">
        <div className="scan-sheet">
          <FileText />
          <i />
          <i />
          <i />
          <i />
          <i />
          <b />
        </div>
        <span />
        <span />
        <span />
      </div>
      <div className="stage-list">
        <div className="technical">
          <ScanLine size={17} /> {run.model === 'test-fixture' ? 'Test analysis' : 'Live analysis'}
        </div>
        <h2 role="status">{names[active]}…</h2>
        <ol>
          {names.map((label, i) => (
            <li key={label} className={i < active ? 'passed' : i === active ? 'active' : ''}>
              <span>
                {i < active ? (
                  <Check size={15} />
                ) : i === active ? (
                  <LoaderCircle className="animate-spin" size={15} />
                ) : (
                  i + 1
                )}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <Action variant="outline" disabled={busy} onClick={cancel}>
          Cancel analysis
        </Action>
        <p>Already sent requests may still use credits.</p>
      </div>
    </section>
  )
}

export type Perform = (task: () => Promise<Analysis>, success: string) => Promise<boolean>
export type EditorProps = {
  run: Analysis
  busy: boolean
  perform: Perform
  dirty: (v: boolean) => void
}
export default function Preflight() {
  const { projectId = '', analysisId = '' } = useParams()
  const [data, set] = useState<Analysis>(),
    [history, setHistory] = useState<Run[]>([]),
    [title, name] = useState('')
  const [error, fail] = useState(''),
    [retry, refresh] = useState(0),
    [busy, wait] = useState(false)
  const tool = new URLSearchParams(window.location.search).get('tool') || ''
  const [jump, sendTo] = useState({ tool: Object.hasOwn(titles, tool) ? tool : '', index: 0 })
  const [tab, select] = useState(jump.tool ? 4 : 0),
    [filter, change] = useState<Category | 'all'>('all')
  const [question, focus] = useState('')
  const [dirty, mark] = useState(false)
  const navigate = useNavigate(),
    toast = useContext(Toast)
  const old = useRef(false)
  const reduce = useReducedMotion()
  const edit = '/app/projects/' + projectId
  function leave() {
    return !busy && (!dirty || window.confirm('Discard your unsaved changes?'))
  }
  useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname && !leave(),
  )
  useEffect(() => {
    if (!dirty && !busy) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, busy])
  useEffect(() => {
    function openCommand(event: Event) {
      if (data?.status !== 'completed' || !leave()) return
      const { tab: destination, tool } = (event as CustomEvent).detail
      if (tab === destination && tab !== 4) return
      mark(false)
      select(destination)
      focus('')
      change('all')
      fail('')
      sendTo((x) => ({ tool, index: x.index + 1 }))
      document.querySelector('.pf')?.scrollIntoView()
    }
    window.addEventListener('br-jump', openCommand)
    return () => window.removeEventListener('br-jump', openCommand)
  })
  const generation = useRef(0)
  useEffect(() => {
    let timer: number
    let closed = false
    const stamp = ++generation.current
    fail('')
    const poll = async () => {
      try {
        const result = await preflight.detail(projectId, analysisId)
        if (closed || generation.current !== stamp) return
        set(result)
        if (running(result.status)) {
          old.current = true
          timer = window.setTimeout(poll, 750)
        } else if (old.current && result.status === 'completed') {
          toast('Preflight complete')
          old.current = false
        }
      } catch (e) {
        if (!closed && stamp === generation.current) fail(message(e))
      }
    }
    Promise.all([projects.get(projectId), preflight.history(projectId)])
      .then(([p, h]) => {
        if (!closed) {
          name(p.name)
          setHistory(h)
          void poll()
        }
      })
      .catch((e) => {
        if (!closed) fail(message(e))
      })
    return () => {
      closed = true
      window.clearTimeout(timer)
    }
  }, [projectId, analysisId, retry, toast])

  const perform: Perform = async (task, success) => {
    if (busy) return false
    wait(true)
    fail('')
    try {
      const next = await task()
      generation.current++
      set(next)
      mark(false)
      toast(success)
      return true
    } catch (e) {
      fail(message(e))
      return false
    } finally {
      wait(false)
    }
  }
  if (!data)
    return error ? <ErrorState text={error} retry={() => refresh((n) => n + 1)} /> : <Skeleton />
  const dataRun = data
  const readOnly = data.outdated
  function go(index: number, category: Category | 'all' = 'all', questionId = '') {
    if (index === tab || !leave()) return
    mark(false)
    sendTo((x) => ({ ...x, tool: '' }))
    select(index)
    change(category)
    focus(questionId)
    fail('')
  }
  const open = data.questions.filter((q) => !q.settled).length
  const controls = { run: data, busy, perform, dirty: mark }
  return (
    <div className="pf">
      <div className="pf-top">
        <Link to={edit} className="text-link">
          <ArrowLeft size={16} /> Edit request
        </Link>
        <label className="run-select">
          <History size={16} />
          <select
            aria-label="Analysis history"
            value={data.id}
            onChange={(e) => {
              const r = history.find((x) => x.id === e.target.value)
              if (r) navigate(route(r))
            }}
          >
            {history.map((r) => (
              <option key={r.id} value={r.id}>
                v{r.project_version} ·{' '}
                {new Date(r.created_at).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · {r.id === data.id ? data.status : r.status}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>
      <div className="pf-title">
        <div>
          <div className="eyebrow">Project preflight · v{data.project_version}</div>
          <h1>{title}</h1>
        </div>
        {data.status === 'completed' && !readOnly && (
          <span className="complete">
            <Check size={16} /> Analysis complete
          </span>
        )}
      </div>
      <p className="model-line">
        {data.provider} / {data.model} {data.model === 'test-fixture' ? '· Automated test data' : ''}
      </p>
      {readOnly && (
        <div className="notice">
          <TriangleAlert size={18} />
          This snapshot is outdated. Analyse the latest saved project to make changes.
          <Link to={edit}>Open editor</Link>
        </div>
      )}
      {error && (
        <div className="notice" role="alert">
          {error}
          <button
            onClick={() => {
              if (leave()) {
                mark(false)
                refresh((n) => n + 1)
              }
            }}
          >
            Reconnect
          </button>
        </div>
      )}
      {running(data.status) ? (
        <Processing
          run={data}
          busy={busy}
          cancel={() => perform(() => preflight.cancel(dataRun), 'Run stopped')}
        />
      ) : data.status !== 'completed' ? (
        <div className="panel stopped">
          <TriangleAlert />
          <h2>{data.status === 'failed' ? 'Analysis failed' : 'Run ' + data.status}</h2>
          <p>{data.error}</p>
          <Action to={edit}>
            Return to request <ArrowRight size={16} />
          </Action>
        </div>
      ) : (
        <>
          <div className="pf-tabs" role="group" aria-label="Analysis views">
            {[0, 1, 4, 2, 3].map((i) => (
              <button key={sections[i]} aria-pressed={tab === i} onClick={() => go(i)}>
                {sections[i]}
                {i === 2 && !!open && <span>{open}</span>}
                {tab === i && (
                  <motion.i
                    layoutId={'preflight-tab-' + data.id}
                    transition={{ duration: reduce ? 0 : 0.27 }}
                  />
                )}
              </button>
            ))}
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            {busy && (
              <motion.div
                className="working"
                role="status"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <LoaderCircle className="animate-spin" size={16} />
                Updating workspace…
              </motion.div>
            )}
          </AnimatePresence>
          <SwitchView id={tab}>
            {tab === 0 && <Overview run={data} go={go} />}
            {tab === 1 && <Intelligence initial={question} run={data} start={filter} go={go} />}
            {tab === 2 && (
              <Interview
                initial={question}
                {...controls}
                onBrief={() => {
                  mark(false)
                  select(3)
                }}
              />
            )}
            {tab === 3 && <DocumentEditor {...controls} />}
            {tab === 4 && (
              <Suspense fallback={<Skeleton />}>
                <Centre
                  key={jump.index}
                  initial={jump.tool}
                  navigateTo={(tab, id) => go(tab, 'all', id)}
                  {...controls}
                  interview={(id) => go(2, 'all', id)}
                  replace={(v) => {
                    set(v)
                    generation.current++
                  }}
                />
              </Suspense>
            )}
          </SwitchView>
        </>
      )}
    </div>
  )
}
