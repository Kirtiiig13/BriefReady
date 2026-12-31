import { preference, remember } from '../utils/preferences'
import { QuickFind } from '../components/QuickFind'
import { useState, useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { NavLink, Link, Route, Routes, useLocation } from 'react-router-dom'
import {
  ArrowUpRight,
  ChevronRight,
  FolderClosed,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Brand, ThemeSwitch } from '../components/UI'
import Projects from '../pages/Projects'
import Editor from '../pages/Editor'
import Preflight from '../pages/Preflight'
import Settings from '../pages/Settings'

const links = [
  ['', 'Dashboard', LayoutDashboard],
  ['/projects', 'My Projects', FolderClosed],
  ['/new', 'New Project', Plus],
  ['/settings', 'Settings', Settings2],
] as const
export default function Workspace() {
  const [compact, collapse] = useState(() => preference('compact') === '1')
  const [drawer, expand] = useState(false)
  const location = useLocation(),
    reduced = useReducedMotion()
  const title =
    links.find(([url]) => '/app' + url === location.pathname)?.[1] ||
    (location.pathname.includes('/preflight/') ? 'Project preflight' : 'Project editor')
  useEffect(() => {
    expand(false)
    document.title = title + ' — BriefReady'
    return () => {
      document.title = 'BriefReady — AI Project Preflight'
    }
  }, [location.pathname, title])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    const width = window.matchMedia('(min-width: 841px)')
    const close = () => expand(false)
    window.addEventListener('keydown', key)
    width.addEventListener('change', close)
    return () => {
      window.removeEventListener('keydown', key)
      width.removeEventListener('change', close)
    }
  }, [])
  return (
    <div className={'app-shell ' + (compact ? 'compact ' : '') + (drawer ? 'drawer' : '')}>
      {drawer && (
        <button
          aria-label="Dismiss navigation"
          tabIndex={-1}
          className="side-shade"
          onClick={() => expand(false)}
        />
      )}
      <aside
        aria-label="Workspace sidebar"
        className="sidebar"
        onClickCapture={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) expand(false)
        }}
      >
        <div className="side-top">
          <Brand />
          <button aria-label="Close navigation" className="icon mobile" onClick={() => expand(false)}>
            <X />
          </button>
        </div>
        <nav aria-label="Workspace">
          {links.map(([url, text, Icon]) => (
            <NavLink
              end
              key={url}
              to={'/app' + url}
              title={text}
              aria-label={text}
              onClick={() => expand(false)}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.i
                      layoutId="active-link"
                      transition={{ type: 'spring', stiffness: 330, damping: 32 }}
                    />
                  )}
                  <Icon />
                  <span>{text}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="side-bottom">
          <Link to="/#demo" aria-label="Sample demo" title="Sample demo">
            <ArrowUpRight />
            <span>Sample demo</span>
          </Link>
          <button
            className="collapse-side"
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => {
              remember('compact', compact ? '0' : '1')
              collapse(!compact)
            }}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="desk" inert={drawer}>
        <header className="bar">
          <div className="flex items-center gap-2">
            <button className="icon mobile" aria-label="Open navigation" onClick={() => expand(true)}>
              <Menu />
            </button>
            <span className="crumb">
              Workspace <ChevronRight size={15} />
            </span>
            {title}
          </div>
          <div className="flex items-center gap-3">
            <QuickFind />
            <Link className="local" to="/app/settings">
              <ShieldCheck size={16} /> Browser workspace
            </Link>
            <ThemeSwitch />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="app-main">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={location.pathname === '/app/projects' ? location.key : location.pathname}
              initial={{ opacity: 0, y: reduced ? 0 : 12 }}
              animate={{ opacity: 1, y: 0, pointerEvents: 'auto' }}
              exit={{ opacity: 0, pointerEvents: 'none' }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              <Routes location={location}>
                <Route index element={<Projects recent />} />
                <Route path="projects" element={<Projects />} />
                <Route path="new" element={<Editor />} />
                <Route path="projects/:projectId" element={<Editor />} />
                <Route path="projects/:projectId/preflight/:analysisId" element={<Preflight />} />
                <Route path="settings" element={<Settings />} />
                <Route
                  path="*"
                  element={
                    <>
                      <h1>Page not found</h1>
                      <Link to="/app" className="text-link">
                        Dashboard
                      </Link>
                    </>
                  }
                />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
