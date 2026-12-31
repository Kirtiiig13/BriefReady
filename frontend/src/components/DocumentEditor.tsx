import Checklist from '../intelligence/Checklist'
import { useContext, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  Copy,
  Download,
  FileText,
  History,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Save,
  ChevronDown,
} from 'lucide-react'
import { BriefEvidence } from './BriefEvidence'
import { preflight, message } from '../services/client'
import { Action, Modal, SwitchView, Toast } from './UI'
import type { EditorProps } from '../pages/Preflight'

export default function DocumentEditor({ run, busy, perform, dirty }: EditorProps) {
  const [preview, show] = useState(false)
  const [selected, view] = useState(0)
  const [field, edit] = useState(''),
    [text, set] = useState('')
  const [pending, wait] = useState(''),
    [error, fail] = useState(''),
    [confirm, ask] = useState(false)
  const toast = useContext(Toast)
  const doc = run.brief!
  const version = doc.revisions.find((r) => r.version === selected) || doc.revisions[0]
  const old = version.version !== doc.revision
  const readOnly = old || run.outdated || doc.needs_update
  const blocked = busy || !!pending || !!field
  const content = Object.entries(version.sections)
  const label = (key: string) =>
    version.edited.includes(key) ? 'User edit · verify against evidence' : 'Generated draft'
  async function download(format: 'pdf' | 'md') {
    wait(format)
    fail('')
    try {
      await preflight.download(run, format, doc.revision)
      toast(format === 'pdf' ? 'PDF download started' : 'Markdown download started')
    } catch (e) {
      fail(message(e))
    } finally {
      wait('')
    }
  }
  async function copy(section = '') {
    const value = content
      .filter(([name]) => !section || name === section)
      .map(([name, body]) => name + ' · ' + label(name) + '\n' + body)
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(value)
      toast(section ? 'Section copied' : 'Brief copied')
      fail('')
    } catch {
      fail('Clipboard unavailable. Use the download buttons or select the text manually.')
    }
  }
  async function save() {
    if (!text.trim() || text.length > 12000) {
      fail('Enter 1–12,000 characters.')
      return
    }
    if (await perform(() => preflight.edit(run, { [field]: text }), 'Section saved')) {
      edit('')
      dirty(false)
      view(0)
      fail('')
    }
  }
  async function generate() {
    ask(false)
    if (await perform(() => preflight.generate(run), 'Brief updated')) {
      view(0)
      edit('')
      fail('')
    }
  }
  return (
    <div className={'document ' + (preview ? 'reading' : '')}>
      <div className="doc-actions">
        <label className="run-select">
          <History size={16} />
          <select
            disabled={blocked}
            aria-label="Brief history"
            value={version.version}
            onChange={(e) => view(Number(e.target.value))}
          >
            {doc.revisions.map((v) => (
              <option key={v.version} value={v.version}>
                Revision {v.version} · {v.origin === 'user' ? 'User edit' : 'Generated'}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        {!readOnly && (
          <div className="pf-actions">
            <button disabled={blocked} className="text-link" onClick={() => copy()}>
              <Copy size={15} />
              Copy brief
            </button>
            <Action disabled={blocked} variant="outline" onClick={() => download('md')}>
              {pending === 'md' ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}
              Markdown
            </Action>
            <Action disabled={blocked} onClick={() => download('pdf')}>
              {pending === 'pdf' ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <FileText size={16} />
              )}
              Export PDF
            </Action>
          </div>
        )}
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {old && (
        <div className="notice">
          Viewing a saved revision.<button onClick={() => view(0)}>Show latest</button>
        </div>
      )}
      {doc.needs_update && !run.outdated && (
        <div className="notice">
          Answers have changed since this draft. Update before editing or exporting.
          <Action disabled={blocked} onClick={() => ask(true)}>
            <RefreshCw size={16} />
            Update brief
          </Action>
        </div>
      )}
      {!readOnly && (
        <div className="brief-regen">
          <button className="text-link" disabled={blocked} onClick={() => ask(true)}>
            <RefreshCw size={16} />
            Regenerate from evidence
          </button>
        </div>
      )}
      {!old && (
        <div hidden={preview}>
          <Checklist run={run} />
        </div>
      )}
      <div className="read-tools">
        <select
          aria-label="Brief outline"
          value=""
          onChange={(e) => {
            const section = document.getElementById('section-' + e.currentTarget.value)
            section?.focus({ preventScroll: true })
            section?.scrollIntoView({ block: 'start' })
          }}
        >
          <option value="" disabled>
            Section outline
          </option>
          {content.map(([key], i) => (
            <option value={i} key={key}>
              {String(i + 1).padStart(2, '0')} · {key}
            </option>
          ))}
        </select>
        <button
          className="text-link"
          aria-pressed={preview}
          disabled={blocked}
          onClick={() => show(!preview)}
        >
          {preview ? 'Close preview' : 'Reading preview'}
        </button>
      </div>
      {preview && (
        <p className="notice">
          Private draft preview · this includes your working notes. Review the frozen scope separately
          in MutualLock.
        </p>
      )}
      <SwitchView id={version.version}>
        <motion.article
          className="panel paper-editor"
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
        >
          <header>
            <span className="technical">BriefReady / Draft {version.version}</span>
            <h2>{version.sections['Project title']}</h2>
            <p>Edits change this document only. They never establish client confirmation.</p>
          </header>
          {content.map(([key, body], i) => (
            <section id={'section-' + i} tabIndex={-1} key={key}>
              <div className="section-head">
                <div>
                  <h3>{key}</h3>
                  <small className={version.edited.includes(key) ? 'changed' : ''}>{label(key)}</small>
                </div>
                <div className="flex">
                  <button
                    className="icon"
                    aria-label={'Copy ' + key}
                    disabled={blocked || run.outdated || doc.needs_update}
                    onClick={() => copy(key)}
                  >
                    <Copy />
                  </button>
                  {!readOnly && (
                    <button
                      className="icon"
                      aria-label={'Edit ' + key}
                      disabled={blocked}
                      onClick={() => {
                        edit(key)
                        set(body)
                        dirty(true)
                        fail('')
                      }}
                    >
                      <Pencil />
                    </button>
                  )}
                </div>
              </div>
              {field === key ? (
                <div className="field">
                  <textarea
                    aria-label={'Edit section ' + key}
                    value={text}
                    onChange={(e) => set(e.target.value)}
                    autoFocus
                    rows={5}
                    maxLength={12000}
                  />
                  <div className="pf-actions">
                    <Action disabled={busy} onClick={save}>
                      <Save size={16} />
                      Save section
                    </Action>
                    <button
                      disabled={busy}
                      className="text-link"
                      onClick={() => {
                        edit('')
                        dirty(false)
                        fail('')
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : !version.edited.includes(key) && body.startsWith('• ') ? (
                <ul className="brief-lines">
                  {body.split('\n').map((line, i) => (
                    <li key={i}>{line.replace(/^• /, '')}</li>
                  ))}
                </ul>
              ) : (
                <p className={body === 'To be confirmed' ? 'pending' : ''}>{body}</p>
              )}
              {!preview && !readOnly && field !== key && !version.edited.includes(key) && (
                <BriefEvidence run={run} section={key} />
              )}
            </section>
          ))}
        </motion.article>
      </SwitchView>
      <AnimatePresence>
        {confirm && (
          <Modal title="Create a fresh revision?" onClose={() => ask(false)}>
            <p>
              Rebuild locally from the validated request and latest answers. Your current edits stay in
              revision history. The new draft starts from the evidence.
            </p>
            <div className="actions">
              <Action variant="outline" onClick={() => ask(false)}>
                Cancel
              </Action>
              <Action onClick={generate}>
                <Check size={16} />
                Generate revision
              </Action>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  )
}
