import { useState } from 'react'
import {
  ArrowRight,
  Check,
  MessageSquareText,
  ScanSearch,
  Send,
  ListChecks,
  ClipboardList,
  CircleHelp,
} from 'lucide-react'
import { motion } from 'motion/react'
import { SwitchView } from './UI'
import { Brief, Evidence, Questions, SampleResults } from './Results'
import { observations } from '../utils/sample'
export { Innovations } from './Innovations'

export function Story() {
  return (
    <section className="wrap section story" id="problem">
      <div data-enter>
        <div className="eyebrow">The scope problem</div>
        <h2>
          It starts with
          <br />
          “just a website.”
        </h2>
        <p className="lead">
          Five features later, you’re still working from a one-line estimate. What would you ask before
          agreeing to a deadline?
        </p>
      </div>
      <div className="story-thread">
        <div className="story-message">
          <span>Client</span>
          <p>I just need a simple website.</p>
        </div>
        <div className="story-message">
          <span>Freelancer</span>
          <p>What features do you need?</p>
        </div>
        <div className="story-message">
          <span>Client</span>
          <p>
            Just <mark>payments</mark>, <mark>delivery tracking</mark>, an <mark>admin panel</mark>,{' '}
            <mark>analytics</mark> and a <mark>mobile app</mark> later.
          </p>
        </div>
      </div>
    </section>
  )
}
const steps = [
  [MessageSquareText, 'Paste request', 'Keep the client’s exact words as the source.'],
  [ScanSearch, 'Analyse requirements', 'Link each stated feature to the request.'],
  [CircleHelp, 'Identify missing details', 'Separate vague wording from missing facts.'],
  [ListChecks, 'Run project preflight', 'Check the risks before promising a delivery date.'],
  [Send, 'Ask smart questions', 'Resolve the decisions that could change the estimate.'],
  [ClipboardList, 'Generate project brief', 'Keep open questions separate from agreed work.'],
] as const
function Step({ step }: { step: number }) {
  if (step === 0) return <Evidence />
  if (step === 1)
    return (
      <>
        <Evidence quote="product pages" />
        <p className="deliverable">
          <Check size={18} />
          Product pages are explicitly requested.
        </p>
      </>
    )
  if (step === 2)
    return (
      <>
        <h3>Needs a closer look</h3>
        {observations.slice(3).map((o) => (
          <div key={o.label} className="step-line">
            {o.label}
            <span>{o.group === 1 ? 'Unclear' : 'Missing'}</span>
          </div>
        ))}
      </>
    )
  if (step === 3)
    return (
      <>
        <h3>Possible scope change</h3>
        <p>“Admin panel” could mean anything from a product editor to a full reporting suite.</p>
        <div className="step-line">
          Next question <ArrowRight size={20} />
        </div>
        <p>Which admin tasks must be ready for launch?</p>
      </>
    )
  if (step === 4) return <Questions />
  return <Brief />
}
export function Workflow() {
  const [step, set] = useState(0)
  return (
    <section className="workflow section" id="how-it-works">
      <div className="wrap">
        <div data-enter>
          <div className="eyebrow">How it works · Sample workflow</div>
          <h2>From first message to brief.</h2>
        </div>
        <div className="flow-grid" data-enter>
          <div className="flow-nav">
            <motion.i animate={{ height: (step * 100) / 6 + '%' }} transition={{ duration: 0.4 }} />
            {steps.map(([Icon, name], i) => (
              <button key={name} aria-pressed={step === i} onClick={() => set(i)}>
                <span>
                  <Icon size={19} />
                </span>
                {name}
                <ArrowRight size={20} />
              </button>
            ))}
          </div>
          <div className="flow-display">
            <div className="flow-sheet">
              <span className="technical">Step 0{step + 1} / 06</span>
              <SwitchView id={step}>
                <div className="step-body">
                  <Step step={step} />
                </div>
              </SwitchView>
            </div>
            <button onClick={() => set((step + 1) % steps.length)}>
              {steps[step][2]}
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
export function Demo() {
  return (
    <section className="section wrap demo" id="demo">
      <div data-enter>
        <div className="eyebrow">Interactive demo · Predefined sample</div>
        <h2>Try a project preflight.</h2>
        <p className="lead">
          Explore a sample store request. Use your workspace to analyse your own request.
        </p>
      </div>
      <SampleResults />
    </section>
  )
}
