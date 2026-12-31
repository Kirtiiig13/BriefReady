import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Menu, X, Play, ScanLine } from 'lucide-react'
import { Action, Brand, Launch, ThemeSwitch } from '../components/UI'
import { SampleLab } from '../components/SampleLab'
import { PreflightArt, Wave } from '../components/PreflightArt'
import { Workflow, Story, Innovations, Demo } from '../components/Showcase'
import { useShowcase } from '../hooks/useShowcase'
import plane from '../assets/plane.svg'

const links = [
  ['How It Works', 'how-it-works'],
  ['Innovations', 'innovations'],
  ['Feature guide', 'toolkit'],
  ['Live Demo', 'demo'],
]
function NavLinks({ close }: { close?: () => void }) {
  return links.map(([label, id]) => (
    <a href={'#' + id} key={id} onClick={close}>
      {label}
    </a>
  ))
}
function Navigation() {
  const [scrolled, setScrolled] = useState(window.scrollY > 10)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 10)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('keydown', key)
    }
  }, [])
  return (
    <header className={'site-header ' + (open || scrolled ? 'fixed-look' : '')}>
      <div className="wrap nav-inner">
        <Brand />
        <nav className="top-links" aria-label="Main">
          <NavLinks />
        </nav>
        <div className="nav-side">
          <ThemeSwitch />
          <Launch />
          <button
            className="icon hamburger"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Mobile"
            className="mobile-links"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <NavLinks close={() => setOpen(false)} />
            <Launch />
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
export default function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  useShowcase(root)
  return (
    <div ref={root} className="landing">
      <Navigation />
      <main id="main" tabIndex={-1}>
        <section className="hero">
          <div className="dots" />
          <div className="wrap hero-content">
            <div className="hero-copy">
              <div className="eyebrow intro-pop">
                <ScanLine size={18} /> AI Project Preflight
              </div>
              <h1>
                {['Clarity before', 'commitment.'].map((line) => (
                  <span className="hero-line" key={line}>
                    {line.split(' ').map((w) => (
                      <span className="hero-word" key={w}>
                        {w}
                        {line.endsWith(w) ? '' : ' '}
                      </span>
                    ))}
                  </span>
                ))}
                <svg className="underline" viewBox="0 0 370 30" fill="none" aria-hidden="true">
                  <motion.path
                    initial={{ pathLength: reduce ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: reduce ? 0 : 0.8, duration: reduce ? 0 : 0.53 }}
                    d="M5 23Q146 -6 361 12Q192 5 70 26"
                    stroke="currentColor"
                    strokeWidth="5.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </h1>
              <p className="intro-pop">
                Turn a vague client message into a clear project brief. Spot hidden risks and agree on
                scope before you start.
              </p>
              <div className="hero-actions intro-pop">
                <Action to="/app/new">
                  Analyse a Request <ArrowRight className="arrow" />
                </Action>
                <Action href="#demo" variant="outline">
                  <Play fill="currentColor" size={16} /> Try Interactive Demo
                </Action>
              </div>
            </div>
            <PreflightArt />
          </div>
        </section>
        <SampleLab />
        <Story />
        <Workflow />
        <Innovations />
        <Demo />
        <section className="closing">
          <Wave />
          <div className="wrap" data-enter>
            <img src={plane} alt="" width="94" />
            <h2>
              Start your next project
              <br />
              with clarity.
            </h2>
            <Launch variant="lime" />
          </div>
        </section>
      </main>
      <footer className="wrap">
        <div>
          <Brand />
          <p>Understand what the client hasn't said yet.</p>
        </div>
        <nav aria-label="Footer">
          <NavLinks />
        </nav>
      </footer>
    </div>
  )
}
