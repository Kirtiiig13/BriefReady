import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowDownRight,
  History,
  GitFork,
  PanelsTopLeft,
  TriangleAlert,
  UserRound,
  CodeXml,
} from 'lucide-react'
import { Action, SwitchView } from './UI'

const phases = [
  [
    'Kickoff',
    '“Unlimited revisions”',
    'A revision limit is missing. Ask how many review rounds fit the price.',
  ],
  [
    'Design',
    'A fourth redesign',
    'A new direction could push the design past sign-off. Agree on a feedback window.',
  ],
  [
    'Launch',
    'The deadline slips',
    'Late changes may delay testing. Decide whether to move the date or defer changes.',
  ],
]
export function TimeMachine() {
  const [stage, set] = useState(1)
  return (
    <div className="time-machine">
      <div className="timeline">
        {phases.map(([name], i) => (
          <button key={name} aria-pressed={stage === i} onClick={() => set(i)}>
            <i />
            {name}
          </button>
        ))}
        <motion.b animate={{ width: (stage * 100) / 3 + '%' }} />
      </div>
      <SwitchView id={stage}>
        <div className="risk">
          <div className="technical">
            <TriangleAlert size={15} /> Possible conflict
          </div>
          <h3>{phases[stage][1]}</h3>
          <p>{phases[stage][2]}</p>
        </div>
      </SwitchView>
    </div>
  )
}
const gaps = [
  [
    'Admin panel',
    'Sales reports, staff permissions and inventory controls.',
    'A form to add and edit products.',
    'Which tasks should each admin role perform?',
  ],
  [
    'Fast delivery',
    'A complete launch in two weeks.',
    'A first design for feedback in two weeks.',
    'What needs to be ready on the target date?',
  ],
]
export function Perspectives() {
  const [index, set] = useState(0)
  const [, a, b, q] = gaps[index]
  const reduce = useReducedMotion()
  return (
    <div className="perspectives">
      <div className="choices">
        {gaps.map(([name], i) => (
          <button key={name} aria-pressed={index === i} onClick={() => set(i)}>
            {name}
          </button>
        ))}
      </div>
      <SwitchView id={index}>
        <div className="pair">
          <div>
            <span>
              <UserRound size={17} /> Client
            </span>
            {a}
          </div>
          <svg viewBox="0 0 80 40" fill="none" aria-hidden="true">
            <motion.path
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.65 }}
              d="M1 20 H25L32 8 46 32 54 20H79"
              stroke="currentColor"
              strokeWidth="3"
            />
          </svg>
          <div>
            <span>
              <CodeXml size={17} /> Freelancer
            </span>
            {b}
          </div>
        </div>
        <p className="key-question">{q}</p>
      </SwitchView>
    </div>
  )
}
const nodes = [
  ['Online payments', 'Gateway', 'Refunds', 'Receipts', 'Security tests'],
  ['Order tracking', 'Carrier API', 'Status page', 'Notifications', 'Order history'],
  ['User accounts', 'Sign-in', 'Profiles', 'Permissions', 'Recovery'],
]
export function Ripple() {
  const [index, set] = useState(0)
  const reduce = useReducedMotion()
  return (
    <div className="ripple">
      <div className="choices">
        {nodes.map(([name], i) => (
          <button key={name} aria-pressed={index === i} onClick={() => set(i)}>
            {name}
          </button>
        ))}
      </div>
      <div key={index} className="network">
        <svg viewBox="0 0 500 230" preserveAspectRatio="none" aria-hidden="true" fill="none">
          {[
            [80, 35],
            [420, 35],
            [80, 195],
            [420, 195],
          ].map(([x, y], i) => (
            <motion.path
              key={i}
              d={'M250 115 C250 ' + y + ' ' + x + ' 115 ' + x + ' ' + y}
              stroke="#8466ff"
              strokeWidth="2.2"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
            />
          ))}
        </svg>
        {nodes[index].map((name, i) => (
          <motion.span
            key={name}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.77 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduce || !i ? 0 : 0.18 + i * 0.08 }}
          >
            {name}
          </motion.span>
        ))}
      </div>
    </div>
  )
}
const features = [
  [
    History,
    'Project Time Machine',
    'Follow an open-ended revision clause from kickoff to launch. Select a stage to see what could happen.',
    TimeMachine,
  ],
  [
    PanelsTopLeft,
    'Dual Perspective AI',
    'One phrase can mean two different things. Switch phrases to compare possible interpretations.',
    Perspectives,
  ],
  [
    GitFork,
    'Requirement Ripple Effect',
    'Choose a feature to trace the work it could introduce. Each connection is a possibility to check.',
    Ripple,
  ],
] as const
export function Innovations() {
  const [selection, set] = useState(0)
  const Visual = features[selection][3]
  return (
    <section id="innovations" className="innovations section">
      <div className="wrap">
        <div data-enter>
          <div className="eyebrow">Innovations · Sample scenarios</div>
          <h2>See the gaps from three angles.</h2>
        </div>
        <div className="feature-grid" data-enter>
          <div className="feature-nav">
            {features.map(([Icon, name, text], i) => (
              <div className={i === selection ? 'selected' : ''} key={name}>
                <button aria-pressed={selection === i} onClick={() => set(i)}>
                  <Icon size={23} />
                  {name}
                  <ArrowDownRight size={18} />
                </button>
                {i === selection && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    {text}
                  </motion.p>
                )}
              </div>
            ))}
          </div>
          <div className="visual">
            <SwitchView id={selection}>
              <Visual />
            </SwitchView>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-4 items-center">
          <Action to="/app/new">
            Analyse your own project <ArrowDownRight size={17} />
          </Action>
          <span className="pf-caption">Open Project Intelligence after your first analysis.</span>
        </div>
      </div>
    </section>
  )
}
