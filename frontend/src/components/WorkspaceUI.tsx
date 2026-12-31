import { AlertCircle, ArrowRight, Check, FileText, Plus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { Action } from './UI'
import plane from '../assets/plane.svg'

export function ErrorState({ text, retry }: { text: string; retry: () => void }) {
  return (
    <div className="panel app-error" role="alert">
      <AlertCircle size={30} />
      <h2>Couldn’t open this view</h2>
      <p>{text}</p>
      <Action variant="outline" onClick={retry}>
        <RefreshCw size={17} /> Try again
      </Action>
      <Link to="/app/projects">Back to projects</Link>
    </div>
  )
}
export function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading projects">
      <i />
      <i />
      <i />
    </div>
  )
}
export function Empty() {
  const reduced = useReducedMotion()
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="empty panel">
      <motion.div className="folder" aria-hidden="true" whileHover="open" initial="rest" animate="rest">
        <div className="folder-back" />
        <motion.div
          className="folder-page"
          variants={{ open: { y: -21, rotate: -9 }, rest: { y: 0, rotate: -5 } }}
        >
          <FileText size={22} />
          <i />
          <i />
          <i />
        </motion.div>
        <div className="folder-front">
          <Check />
        </div>
        <motion.img
          src={plane}
          alt=""
          animate={reduced ? {} : { y: [0, -8, 0], rotate: [0, 5, 0] }}
          transition={{ duration: 3.2, repeat: 1, ease: 'easeInOut' }}
        />
      </motion.div>
      <div className="first-copy">
        <div className="eyebrow">Your first preflight</div>
        <h2>Start with a client request.</h2>
        <p>
          Give your first project a name and paste the client’s message. Save it here to pick up later.
        </p>
        <Action to="/app/new">
          <Plus size={18} /> Create Project
        </Action>
        <Link to="/#demo" className="text-link">
          Explore the sample <ArrowRight size={16} />
        </Link>
      </div>
    </motion.div>
  )
}
