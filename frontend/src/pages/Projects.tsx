import { preference, remember } from '../utils/preferences'
import { Continue, Snapshot } from '../components/Activity'
import { LayoutGrid, List } from 'lucide-react'
import { useState, useEffect, useContext, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  ChevronDown,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { Action, Modal, Toast } from '../components/UI'
import { Empty, ErrorState, Skeleton } from '../components/WorkspaceUI'
import { projects, message } from '../services/client'
import { statuses, type Summary } from '../types/project'

function RowMenu({ item, act }: { item: Summary; act: (mode: 'rename' | 'delete') => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  return (
    <div
      ref={ref}
      className="row-menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false)
          ref.current?.querySelector('button')?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        className="icon"
        aria-label={'Actions for ' + item.name}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ y: -5, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0, y: -4 }}
            className="menu-panel"
          >
            <button
              onClick={() => {
                setOpen(false)
                act('rename')
              }}
            >
              <Pencil size={16} />
              Rename
            </button>
            <button
              onClick={() => {
                setOpen(false)
                act('delete')
              }}
            >
              <Trash2 size={16} />
              Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
export default function Projects({ recent = false }: { recent?: boolean }) {
  const { data, setData, error, retry } = useResource(projects.list)
  const feed = useResource(projects.activity)
  const [sort, order] = useState('Recent'),
    [grid, tile] = useState(preference('view') === 'grid')
  const [query, search] = useState(''),
    [filter, change] = useState('all')
  const [modal, setModal] = useState<{ item: Summary; mode: 'delete' | 'rename' }>()
  const [busy, wait] = useState(false),
    [problem, fail] = useState(''),
    [name, rename] = useState('')
  const reduced = useReducedMotion(),
    toast = useContext(Toast)
  const rows = (data || []).filter(
    (p) =>
      (filter === 'all' || p.status === filter) &&
      [p.name, p.client_name].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  )
  if (sort === 'A–Z') rows.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'Oldest') rows.reverse()
  const limit = recent && !query && filter === 'all' ? 5 : rows.length
  const deleting = modal?.mode === 'delete'
  async function confirm(e: React.FormEvent) {
    e.preventDefault()
    if (!modal || !data || busy) return
    const { item } = modal
    wait(true)
    fail('')
    try {
      const others = data.filter((p) => p.id !== item.id)
      if (deleting) {
        await projects.remove(item.id, item.version)
        setData(others)
        toast('Project deleted')
      } else {
        if (!name.trim()) throw new Error('Enter a project name.')
        const saved = await projects.update(item.id, { name: name.trim(), version: item.version })
        setData([saved, ...others])
        feed.retry()
        toast('Project renamed')
      }
      setModal(undefined)
    } catch (e) {
      fail(message(e))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{recent ? 'Your workspace' : 'Project library'}</div>
          <h1>{recent ? 'Dashboard' : 'My Projects'}</h1>
        </div>
        {!!data?.length && (
          <Action to="/app/new">
            <Plus size={18} /> Create Project
          </Action>
        )}
      </div>
      {error ? (
        <ErrorState text={error} retry={retry} />
      ) : !data ? (
        <Skeleton />
      ) : !data.length ? (
        <Empty />
      ) : (
        <>
          {feed.error ? (
            <button className="text-link" onClick={feed.retry}>
              Activity unavailable · Retry
            </button>
          ) : (
            recent && feed.data && <Continue items={data} feed={feed.data} />
          )}
          <div className="project-toolbar">
            <div className="search">
              <Search size={19} />
              <input
                type="search"
                placeholder="Search projects or clients"
                aria-label="Search projects or clients"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {query && (
                <button aria-label="Clear search" className="icon" onClick={() => search('')}>
                  <X />
                </button>
              )}
            </div>
            <div className="filters">
              {['all', ...statuses].map((s) => (
                <button key={s} aria-pressed={filter === s} onClick={() => change(s)}>
                  {filter === s && <motion.i layoutId="filter" />}
                  {s}
                </button>
              ))}
            </div>
            <div className="mobile-filter">
              <select
                aria-label="Filter status"
                value={filter}
                onChange={(e) => change(e.target.value)}
              >
                {['all', ...statuses].map((s) => (
                  <option value={s} key={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </div>
          </div>
          <div className="list-title">
            <h2>
              {query || filter !== 'all'
                ? 'Matching projects'
                : recent
                  ? 'Recent projects'
                  : 'All projects'}{' '}
              <motion.span
                key={rows.length}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {Math.min(rows.length, limit)}
              </motion.span>
            </h2>
            {recent && (
              <Link className="text-link" to="/app/projects">
                View all <ArrowRight size={15} />
              </Link>
            )}
          </div>
          <div className="arrange">
            <select aria-label="Sort projects" value={sort} onChange={(e) => order(e.target.value)}>
              {['Recent', 'Oldest', 'A–Z'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button
              aria-label={grid ? 'List view' : 'Grid view'}
              onClick={() => {
                remember('view', grid ? 'list' : 'grid')
                tile(!grid)
              }}
            >
              {grid ? <List size={18} /> : <LayoutGrid size={18} />}
            </button>
          </div>
          <div className={'project-list ' + (grid ? 'tiles' : '')}>
            {rows.slice(0, limit).map((p, index) => (
              <motion.article
                layout="position"
                className="panel project-row"
                key={p.id}
                initial={{ opacity: 0, y: reduced ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0 : Math.min(index * 0.044, 0.28), duration: 0.25 }}
              >
                <Link to={'/app/projects/' + p.id} className="row-link">
                  <span className="doc-icon">
                    <FileText size={22} />
                  </span>
                  <div className="row-name">
                    <h3>{p.name}</h3>
                    <p>{p.client_name || 'No client specified'}</p>
                  </div>
                  <span className={'status ' + p.status}>{p.status}</span>
                  <time dateTime={p.updated_at}>
                    {new Date(p.updated_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </time>
                </Link>
                {feed.data?.[p.id] && <Snapshot a={feed.data[p.id]} />}
                <RowMenu
                  item={p}
                  act={(mode) => {
                    rename(p.name)
                    fail('')
                    setModal({ item: p, mode })
                  }}
                />
              </motion.article>
            ))}
            {!rows.length && (
              <div className="panel no-results">
                <h2>No matching projects</h2>
                <button
                  className="text-link"
                  onClick={() => {
                    search('')
                    change('all')
                  }}
                >
                  Clear search and filters
                </button>
              </div>
            )}
          </div>
        </>
      )}
      <AnimatePresence>
        {modal && (
          <Modal
            title={deleting ? 'Delete project?' : 'Rename project'}
            onClose={() => {
              if (!busy) setModal(undefined)
            }}
          >
            <form onSubmit={confirm}>
              {deleting ? (
                <p>“{modal.item.name}” and its saved request will be permanently deleted.</p>
              ) : (
                <label className="field mt-5">
                  Project name
                  <input
                    maxLength={120}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                    autoFocus
                  />
                </label>
              )}
              {problem && (
                <p role="alert" className="problem">
                  {problem}
                </p>
              )}
              <div className="actions">
                <Action variant="outline" disabled={busy} onClick={() => setModal(undefined)}>
                  Cancel
                </Action>
                <Action variant={deleting ? 'danger' : ''} type="submit" disabled={busy}>
                  {busy ? 'Working…' : deleting ? 'Delete project' : 'Save name'}
                </Action>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </>
  )
}
