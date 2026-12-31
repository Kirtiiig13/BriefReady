import { useState, useCallback, useEffect, useContext, useRef } from 'react'
import { useBlocker, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  ArrowLeft,
  LoaderCircle,
  Save,
  Maximize2,
  Minimize2,
  FileInput,
  CheckCircle2,
  Trash2,
  ScanLine,
} from 'lucide-react'
import { Action, Modal, Toast, SwitchView } from '../components/UI'
import { Skeleton, ErrorState } from '../components/WorkspaceUI'
import { useResource } from '../hooks/useResource'
import { Consent, Previous } from '../components/Provider'
import { route } from '../types/preflight'
import { projects, message, preflight } from '../services/client'
import { statuses, type Fields, type Project } from '../types/project'
import { sample } from '../utils/sample'

const empty: Fields = {
  name: '',
  client_name: '',
  description: '',
  original_request: '',
  status: 'draft',
}
const fields = (p: Fields): Fields => ({
  name: p.name,
  client_name: p.client_name || '',
  description: p.description,
  original_request: p.original_request,
  status: p.status,
})
type Dialog = 'clear' | 'replace' | 'analysis' | null

export default function Editor() {
  const { projectId } = useParams()
  const load = useCallback(async () => (projectId ? projects.get(projectId) : null), [projectId])
  const { data, error, retry } = useResource(load)
  return error ? (
    <ErrorState text={error} retry={retry} />
  ) : data === undefined ? (
    <Skeleton />
  ) : (
    <Draft saved={data} />
  )
}
function Draft({ saved }: { saved: Project | null }) {
  const [record, update] = useState(saved)
  const [form, set] = useState<Fields>(fields(saved || empty))
  const [busy, wait] = useState(false),
    [expanded, expand] = useState(false)
  const [error, fail] = useState(''),
    [dialog, open] = useState<Dialog>(null)
  const navigate = useNavigate(),
    toast = useContext(Toast)
  const name = useRef<HTMLInputElement>(null),
    request = useRef<HTMLTextAreaElement>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(fields(record || empty))
  const bypass = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !bypass.current && (busy || dirty) && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty && !busy) return
    function leave(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty, busy])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const patch = (change: Partial<Fields>) => {
    set((v) => ({ ...v, ...change }))
    fail('')
  }
  const save = async (e?: React.FormEvent, run = false) => {
    e?.preventDefault()
    if (busy) return
    if (!form.name.trim()) {
      fail('Give your project a name before saving.')
      name.current?.focus()
      return
    }
    wait(true)
    fail('')
    try {
      const body = { ...form, name: form.name.trim(), client_name: form.client_name?.trim() || null }
      const next =
        record && !dirty
          ? record
          : record
            ? await projects.update(record.id, { ...body, version: record.version })
            : await projects.create(body)
      update(next)
      set(fields(next))
      toast(next.status === 'draft' ? 'Draft saved' : 'Project saved')
      if (run) {
        const job = await preflight.start(next)
        bypass.current = true
        navigate(route(job), { replace: !record })
      } else if (!record) {
        bypass.current = true
        navigate('/app/projects/' + next.id, { replace: true })
      }
    } catch (e) {
      fail(message(e))
    } finally {
      wait(false)
    }
  }
  const status = busy ? 'Saving…' : dirty ? 'Unsaved changes' : record ? 'Saved' : 'New draft'
  function insert(text: string) {
    patch({ original_request: text })
    open(null)
    requestAnimationFrame(() => request.current?.focus())
  }
  function analyse() {
    if (!form.original_request.trim()) {
      fail('Paste a client request or use the sample first.')
      request.current?.focus()
      return
    }
    if (!form.name.trim()) {
      fail('Give your project a name before starting analysis.')
      name.current?.focus()
      return
    }
    fail('')
    open('analysis')
  }
  return (
    <>
      <div className="editor-heading">
        <button type="button" className="text-link" onClick={() => navigate('/app/projects')}>
          <ArrowLeft size={16} /> My Projects
        </button>
        <div className="save-status" role="status">
          <SwitchView id={status}>
            {busy ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : !dirty && record ? (
              <CheckCircle2 size={16} />
            ) : (
              <i />
            )}
            {status}
          </SwitchView>
        </div>
      </div>
      <h1>{record ? 'Edit project' : 'New project'}</h1>
      <p className="editor-tip">
        Keep the client’s words intact. Add your own context in the project description.
      </p>
      {record && <Previous project={record.id} />}
      <form className="editor" onSubmit={save}>
        <fieldset disabled={busy} className="panel editor-panel">
          <legend className="sr-only">Project details</legend>
          <div className="fields">
            <label className="field">
              Project name
              <input
                ref={name}
                aria-required="true"
                placeholder="e.g. Coastline store"
                value={form.name}
                maxLength={120}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <label className="field">
              <span>
                Client name <small>Optional</small>
              </span>
              <input
                value={form.client_name ?? ''}
                placeholder="Client or organisation"
                maxLength={120}
                onChange={(e) => patch({ client_name: e.target.value })}
              />
            </label>
            <label className="field">
              Status
              <select
                value={form.status}
                onChange={(e) => patch({ status: e.target.value as Fields['status'] })}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field desc">
            <span>
              Project description <small>Optional</small>
            </span>
            <textarea
              rows={2}
              placeholder="Add context for your team…"
              maxLength={4000}
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
          <div className="request-top">
            <label htmlFor="request">Client request</label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="text-link"
                onClick={() => (form.original_request ? open('replace') : insert(sample))}
              >
                <FileInput size={16} /> Use sample
              </button>
              <button
                className="icon"
                type="button"
                aria-label={expanded ? 'Collapse input' : 'Expand input'}
                aria-expanded={expanded}
                onClick={() => {
                  expand(!expanded)
                  request.current?.focus()
                }}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
          </div>
          <div className="request-box">
            <textarea
              className={expanded ? 'expanded' : ''}
              id="request"
              ref={request}
              value={form.original_request}
              placeholder="Paste your client’s message here, exactly as they wrote it…"
              maxLength={50000}
              onChange={(e) => patch({ original_request: e.target.value })}
            />
            <div className="request-bottom">
              <button type="button" disabled={!form.original_request} onClick={() => open('clear')}>
                <Trash2 size={15} /> Clear input
              </button>
              <span>{form.original_request.length.toLocaleString('en-US')} / 50,000</span>
            </div>
            <motion.i animate={{ scaleX: form.original_request.length / 50000 }} />
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="problem">
            {error}
          </p>
        )}
        <div className="editor-actions">
          <span className="phase-note">
            <ScanLine size={17} /> Complete an analysis to unlock Project Intelligence.
          </span>
          <Action type="submit" variant="outline" disabled={busy}>
            {busy ? <LoaderCircle className="animate-spin" size={17} /> : <Save size={17} />}
            {busy ? 'Saving…' : form.status === 'draft' ? 'Save draft' : 'Save changes'}
          </Action>
          <Action disabled={busy} onClick={analyse}>
            Analyse request <ArrowRight className="arrow" />
          </Action>
        </div>
      </form>
      <AnimatePresence>
        {dialog === 'analysis' && (
          <Consent
            key="analysis"
            busy={busy}
            close={() => {
              if (!busy) open(null)
            }}
            start={() => save(undefined, true)}
            problem={error}
          />
        )}
        {(dialog === 'clear' || dialog === 'replace') && (
          <Modal
            key="replace"
            title={dialog === 'clear' ? 'Clear request?' : 'Replace with sample?'}
            onClose={() => open(null)}
          >
            <p>
              This replaces the text in the editor. Your saved project stays unchanged until you save
              again.
            </p>
            <div className="actions">
              <Action variant="outline" onClick={() => open(null)}>
                Cancel
              </Action>
              <Action onClick={() => insert(dialog === 'clear' ? '' : sample)}>
                {dialog === 'clear' ? 'Clear input' : 'Replace text'}
              </Action>
            </div>
          </Modal>
        )}
        {blocker.state === 'blocked' && !busy && (
          <Modal key="unsaved" title="Leave without saving?" onClose={() => blocker.reset()}>
            <p>Leaving will discard your unsaved edits.</p>
            <div className="actions">
              <Action variant="outline" onClick={() => blocker.reset()}>
                Keep editing
              </Action>
              <Action variant="danger" onClick={() => blocker.proceed()}>
                Discard edits
              </Action>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </>
  )
}
