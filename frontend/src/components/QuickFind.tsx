import { useState, useEffect, useContext, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search, ArrowUpRight } from 'lucide-react'
import { Modal, Theme } from './UI'
import { titles } from '../scope/model'
import { names } from '../intelligence/model'
import { projects } from '../services/client'
import { useResource } from '../hooks/useResource'
export const views = ['Overview', 'Requirements', 'Interview', 'Project brief', 'Project Intelligence']
export function QuickFind() {
  const [open, set] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.repeat) {
        e.preventDefault()
        if (!document.querySelector('.drawer,.app-shell dialog[open],dialog[open]') || open) set(!open)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
  return (
    <>
      <button
        type="button"
        aria-label="Quick actions"
        className="quick"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => set(true)}
      >
        <Search size={16} />
        <span>Quick actions</span>
        <kbd>⌘ / Ctrl K</kbd>
      </button>
      {open && <Picker close={() => set(false)} />}
    </>
  )
}
function Picker({ close }: { close: () => void }) {
  const navigate = useNavigate(),
    location = useLocation(),
    { toggle } = useContext(Theme)
  const feed = useResource(projects.list),
    [q, type] = useState(''),
    [index, active] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const id = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [])
  const options: { label: string; group: string; do: () => void }[] = []
  if (location.pathname.includes('/preflight/') && document.querySelector('.pf-tabs')) {
    const jump = (tab: number, tool = '') =>
      window.dispatchEvent(new CustomEvent('br-jump', { detail: { tab, tool } }))
    views.forEach((label, i) => options.push({ label, group: 'Current analysis', do: () => jump(i) }))
    Object.entries({ ...titles, ...names })
      .filter(([k]) => !['explain', 'simulation'].includes(k))
      .forEach(([k, label]) =>
        options.push({ label, group: 'Project Intelligence', do: () => jump(4, k) }),
      )
  }
  for (const [label, path] of Object.entries({
    'New project': '/app/new',
    Dashboard: '/app',
    'My projects': '/app/projects',
    Settings: '/app/settings',
    'Sample walkthrough': '/#demo',
  }))
    options.push({ label, group: 'Workspace', do: () => navigate(path) })
  options.push({ label: 'Switch theme', group: 'Appearance', do: toggle })
  feed.data?.forEach((p) =>
    options.push({
      label: p.name,
      group: p.client_name || 'Project',
      do: () => navigate('/app/projects/' + p.id),
    }),
  )
  const shown = options.filter((o) =>
    (o.label + ' ' + o.group).toLowerCase().includes(q.trim().toLowerCase()),
  )
  const pick = (i: number) => {
    if (shown[i]) {
      close()
      shown[i].do()
    }
  }
  return (
    <Modal title="Quick actions" onClose={close}>
      <div className="picker">
        <label className="field">
          <input
            ref={input}
            role="combobox"
            aria-label="Find a tool or project"
            aria-controls="choices"
            aria-expanded="true"
            aria-activedescendant={shown[index] ? 'choice-' + index : undefined}
            value={q}
            placeholder="Find a tool, project or action…"
            onChange={(e) => {
              type(e.target.value)
              active(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') pick(index)
              if (['ArrowUp', 'ArrowDown'].includes(e.key) && shown.length) {
                e.preventDefault()
                const i = (index + (e.key === 'ArrowUp' ? -1 : 1) + shown.length) % shown.length
                active(i)
                document.getElementById('choice-' + i)?.scrollIntoView({ block: 'nearest' })
              }
            }}
          />
        </label>
        <div role="listbox" aria-label="Results" id="choices" key={q}>
          {shown.map((o, i) => (
            <button
              type="button"
              role="option"
              aria-selected={i === index}
              tabIndex={-1}
              key={i}
              id={'choice-' + i}
              onClick={() => pick(i)}
            >
              <span>
                {o.label}
                <small>{o.group}</small>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </div>
        {!shown.length && <p role="status">No results. Try a shorter search.</p>}
        {feed.error && <button onClick={feed.retry}>Retry project list</button>}
        <small>↑ ↓ Navigate · Enter to open · Esc to close</small>
      </div>
    </Modal>
  )
}
