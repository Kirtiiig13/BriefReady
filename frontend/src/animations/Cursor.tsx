import { useEffect, useState } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'

export default function Cursor() {
  const reduced = useReducedMotion()
  const px = useMotionValue(-80),
    py = useMotionValue(-80)
  const x = useSpring(px, { damping: 31, stiffness: 570, mass: 0.43 })
  const y = useSpring(py, { damping: 31, stiffness: 570, mass: 0.43 })
  const [state, set] = useState('hidden')
  useEffect(() => {
    const media = matchMedia('(hover:hover) and (pointer:fine) and (any-pointer:coarse)')
    if (reduced || media.matches || !matchMedia('(hover:hover) and (pointer:fine)').matches) return
    function hide() {
      set('hidden')
      document.documentElement.classList.remove('pointer')
    }
    function move(e: PointerEvent) {
      const t = e.target
      if (
        !(t instanceof Element) ||
        e.pointerType !== 'mouse' ||
        t.closest('input,textarea,select,[contenteditable],dialog')
      )
        return hide()
      document.documentElement.classList.add('pointer')
      px.set(e.clientX)
      py.set(e.clientY)
      set(
        t.closest('a,button,summary,label[for]')
          ? 'link'
          : t.closest('[data-drag],.react-flow__node')
            ? 'drag'
            : 'idle',
      )
    }
    document.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', hide)
    window.addEventListener('blur', hide)
    return () => {
      hide()
      document.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', hide)
      window.removeEventListener('blur', hide)
    }
  }, [reduced, px, py])
  if (reduced) return null
  return (
    <div className={'cursor ' + state} aria-hidden="true">
      <motion.i style={{ x: px, y: py }} />
      <motion.div style={{ x, y }}>
        <b>{state === 'drag' ? 'DRAG' : ''}</b>
      </motion.div>
    </div>
  )
}
