import { useLayoutEffect, useRef, useState } from 'react'
import {
  CircleCheck,
  CircleHelp,
  CircleDashed,
  MessagesSquare,
  RotateCcw,
  Check,
  Clock3,
  CreditCard,
  ScanLine,
  ArrowUpRight,
} from 'lucide-react'
import gsap from 'gsap'
import { motion, useReducedMotion, useSpring } from 'motion/react'
import plane from '../assets/plane.svg'

const rows = [
  { Icon: CircleCheck, name: 'Online payments', count: 'Confirmed', color: 'green' },
  { Icon: CircleHelp, name: 'Launch date', count: 'Unclear', color: 'amber' },
  { Icon: CircleDashed, name: 'Budget limit', count: 'Missing', color: 'coral' },
  { Icon: MessagesSquare, name: 'Client questions', count: '04', color: 'indigo' },
]

export function Wave() {
  return (
    <svg
      viewBox="0 0 1280 680"
      preserveAspectRatio="none"
      className="hero-wave"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 34 }, (_, i) => (
        <path
          key={i}
          stroke="currentColor"
          strokeWidth=".95"
          d={
            'M -100 ' +
            (590 + i * 4) +
            ' C 350 ' +
            (1040 - i * 12) +
            ' 540 ' +
            (160 + i * 13) +
            ' 893 ' +
            (391 + i * 5) +
            ' S 1270 ' +
            (220 + i * 9) +
            ' 1420 ' +
            (30 + i * 4)
          }
        />
      ))}
    </svg>
  )
}
const notes = [
  'The client asked for online payments. Which methods should the shop accept?',
  '“Quickly” leaves the launch date open. Is there a fixed deadline?',
  'The request gives no spending limit. What total can the client approve?',
  'Ask about timing, budget, payment methods and who will manage the store.',
]
export function PreflightArt() {
  const root = useRef<HTMLDivElement>(null)
  const [replay, run] = useState(0)
  const [inspect, setInspect] = useState(-1)
  const reduced = useReducedMotion()
  const rx = useSpring(0, { stiffness: 100, damping: 17 }),
    ry = useSpring(0, { stiffness: 100, damping: 17 })
  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (reduced || e.pointerType !== 'mouse') return
    const b = e.currentTarget.getBoundingClientRect(),
      power = e.buttons ? 19 : 8
    rx.set((0.5 - (e.clientY - b.y) / b.height) * power)
    ry.set(((e.clientX - b.x) / b.width - 0.5) * power)
  }
  useLayoutEffect(() => {
    if (reduced) return
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ defaults: { ease: 'power3.out' } })
      t.from('.mail-tag', { opacity: 0, scale: 0.75, y: -24, stagger: 0.14, duration: 0.54 })
        .from('.folio', { opacity: 0, rotate: -10, y: 42, duration: 0.64 }, 0.1)
        .from('.flight-plane', { x: -80, y: 38, rotation: 20, opacity: 0, duration: 0.95 }, 0.35)
        .from('.file-doc', { yPercent: 36, rotation: -7, duration: 0.94 }, 0.37)
        .fromTo(
          '.file-spark',
          { opacity: 0, scale: 0.2 },
          { opacity: 1, scale: 1, stagger: 0.11, duration: 0.23 },
          0.2,
        )
        .to(
          '.file-spark',
          { x: (i) => (i === 0 ? 100 : -95), y: 68, opacity: 0, scale: 0, stagger: 0.1, duration: 0.5 },
          0.5,
        )
        .fromTo(
          '.scanner',
          { opacity: 0, yPercent: 0 },
          { opacity: 1, yPercent: 1300, duration: 0.76 },
          0.6,
        )
        .to('.scanner', { opacity: 0, duration: 0.18 }, 1.33)
        .from('.paper-row', { x: -18, opacity: 0, stagger: 0.115, duration: 0.45 }, 0.76)
        .from(
          '.check-pin',
          { opacity: 0, scale: 1.55, rotation: 55, duration: 0.5, ease: 'back.out(2)' },
          1.52,
        )
    }, root)
    return () => ctx.revert()
  }, [replay, reduced])
  return (
    <div className="art flight" ref={root}>
      <div
        className="art-stage"
        data-drag={!reduced || undefined}
        onPointerMove={tilt}
        onPointerLeave={() => {
          rx.set(0)
          ry.set(0)
        }}
      >
        <svg className="flight-path" aria-hidden="true" viewBox="0 0 600 560" fill="none">
          <path d="M-55 390 C25 465 118 392 76 334 S4 384 124 415 C313 470 592 422 588 294 S394 193 464 84 C479 54 511 55 531 58" />
          <path d="M55 132 Q190 -12 361 78" />
        </svg>
        <motion.div className="tilt" style={{ rotateX: rx, rotateY: ry }}>
          <div className="folio">
            <div className="back-cover" />
            <div className="file-leaf" />
            <div className="file-doc">
              <div className="file-mast">
                <img alt="" width="30" height="30" src="/mark.svg" /> Project brief{' '}
                <small>01 / 01</small>
              </div>
              <div className="file-rows">
                {rows.map(({ Icon, name, color, count }, i) => (
                  <button
                    key={name}
                    aria-pressed={i === inspect}
                    className={'paper-row ' + color}
                    onClick={() => setInspect(i === inspect ? -1 : i)}
                  >
                    <Icon />
                    {name}
                    <b>{count}</b>
                  </button>
                ))}
              </div>
              <div className="scanner" />
            </div>
            <div className="file-cover">
              <div>
                <ScanLine /> Preflight <span> / </span> 01{' '}
              </div>
              <span className="barcode" />
            </div>
            <div className="check-pin">
              <Check />
            </div>
          </div>
          <img alt="" draggable="false" className="flight-plane" src={plane} />
          <button className="mail-tag mail-first" onClick={() => setInspect(0)}>
            <CreditCard /> “Add <mark>payments</mark>”
          </button>
          <button className="mail-tag mail-last" onClick={() => setInspect(1)}>
            <Clock3 /> “Need it <mark>quickly</mark>”
          </button>
          <i className="file-spark" />
          <i className="file-spark plus" />
        </motion.div>
      </div>
      {inspect >= 0 ? (
        <button className="flight-note" aria-live="polite" onClick={() => setInspect(-1)}>
          {notes[inspect]} <span aria-label="Close">×</span>
        </button>
      ) : (
        <div className="flight-tools">
          <a href="#demo">
            Sample brief <ArrowUpRight size={14} />
          </a>
          {!reduced && (
            <button onClick={() => run((n) => n + 1)}>
              <RotateCcw size={14} /> Replay sample
            </button>
          )}
        </div>
      )}
    </div>
  )
}
