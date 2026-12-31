import {
  useContext,
  createContext,
  useEffect,
  useRef,
  useId,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useIsPresent, useReducedMotion, useSpring } from 'motion/react'
import { ArrowUpRight, Moon, Sun, X } from 'lucide-react'

export const Theme = createContext({ dark: false, toggle: () => {} })
export const Toast = createContext((_text: string) => {})
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" aria-label="BriefReady home" className="brand">
      <img src="/mark.svg" alt="" width="37" height="37" />
      {!compact && 'BriefReady'}
    </Link>
  )
}
export function ThemeSwitch() {
  const { dark, toggle } = useContext(Theme)
  return (
    <button
      className="icon theme"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(dark)}
          initial={{ rotate: -80, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          exit={{ rotate: 80, opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {dark ? <Sun /> : <Moon />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

export function Action({
  to,
  href,
  children,
  variant = '',
  className = '',
  magnetic = true,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  to?: string
  href?: string
  variant?: string
  magnetic?: boolean
}) {
  const x = useSpring(0, { stiffness: 330, damping: 23 }),
    y = useSpring(0, { stiffness: 330, damping: 23 })
  const reduced = useReducedMotion()
  const shared = {
    className: 'btn ' + variant + ' ' + className,
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!magnetic || !e.currentTarget.closest('.landing') || reduced || e.pointerType !== 'mouse')
        return
      const b = e.currentTarget.getBoundingClientRect()
      x.set((e.clientX - b.left - b.width / 2) * 0.095)
      y.set((e.clientY - b.top - b.height / 2) * 0.16)
    },
    onPointerLeave: () => {
      x.set(0)
      y.set(0)
    },
    children: <span>{children}</span>,
  }
  return (
    <motion.span className="magnet" style={{ x, y }} whileTap={{ scale: 0.965 }}>
      {to ? (
        <Link to={to} {...shared} />
      ) : href ? (
        <a href={href} {...shared} />
      ) : (
        <button type="button" {...shared} {...props} />
      )}
    </motion.span>
  )
}

export function Launch({ variant = 'night' }: { variant?: string }) {
  return (
    <Action to="/app" variant={variant}>
      Launch Workspace <ArrowUpRight className="arrow" />
    </Action>
  )
}

// Outgoing views can animate but cannot receive pointer, keyboard or assistive interactions.
function ViewContents({ children }: { children: ReactNode }) {
  const visible = useIsPresent()
  return (
    <div style={{ display: 'contents' }} inert={!visible} aria-hidden={!visible}>
      {children}
    </div>
  )
}

export function SwitchView({ id, children }: { id: number | string; children: ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: reduced ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0 : 0.24 }}
      >
        <ViewContents>{children}</ViewContents>
      </motion.div>
    </AnimatePresence>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <motion.dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      initial={{ scale: 0.96, opacity: 0, y: 18 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.98, opacity: 0, y: 12 }}
      transition={{ duration: 0.19 }}
    >
      <div className="dialog-body">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon" onClick={onClose} aria-label="Close dialog">
            <X />
          </button>
        </div>
        {children}
      </div>
    </motion.dialog>
  )
}
