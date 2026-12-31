import { useState } from 'react'
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Check,
  GitCompareArrows,
  LockKeyhole,
  RotateCcw,
  ScanLine,
  ShieldCheck,
} from 'lucide-react'
import { Modal, SwitchView } from './UI'

const tour = [
  [
    'Request',
    'An online clothing shop',
    '“I need a modern site for selling clothes. Customers should browse, add items to their cart and pay online. I want an admin panel, tracking and unlimited revisions. Make it mobile-friendly and finish quickly on a reasonable budget.”',
    'Start with the client’s own words.',
  ],
  [
    'Evidence',
    'Online checkout',
    '“pay online” gives us an explicit requirement. The client hasn’t specified which payment provider to use.',
    'Confirmed · Online payments',
  ],
  [
    'Missing details',
    'How soon is quickly?',
    '“Quickly” describes urgency. It doesn’t give us a date. There is also no spending limit or named courier.',
    'Unclear · Delivery target',
  ],
  [
    'Interview',
    'Agree on a target',
    'In this example the client answers, “Target eight weeks after kickoff. Keep this scope within ₹80,000.”',
    'Sample answer · Budget and timeline',
  ],
  [
    'Project Time Machine',
    'Unlimited revisions could delay launch',
    'Discovery → Design → Handover. Repeated revisions in design could push back delivery. Ask how feedback is consolidated before estimating.',
    'Hypothetical risk · Design',
  ],
  [
    'Dual Perspective AI',
    'One panel, two possible readings',
    'The client may expect sales reports and staff roles. The developer may plan product and order management. Which actions are required at launch?',
    'Open gap · Admin panel',
  ],
  [
    'Requirement Ripple Effect',
    'Follow a dependency',
    'Checkout → Hosted payments → Order verification → Confirmation. Each step needs its own test. A proposed connection still needs review.',
    'Possible dependencies · Payments',
  ],
  [
    'HiddenScope',
    'Who prepares the catalogue?',
    'Customers need product photos and size charts. The brief does not say who provides them. Add that question to the interview.',
    'Suggestion · Content',
  ],
  [
    'Responsibility Tracker',
    'A handoff with an owner',
    'The sample client agrees to supply photos, descriptions and size charts before catalogue implementation.',
    'Client · Agreed in this example',
  ],
  [
    'Acceptance Criteria',
    'One click, one item',
    'Given an empty cart and an available shirt, when the shopper clicks Add to Cart once, then the cart shows one shirt at its listed price.',
    'Example criterion · Test execution pending',
  ],
  [
    'Requirement Stress Test',
    'What happens when stock runs out?',
    'The brief doesn’t say how checkout handles an item that sells out while in the cart. Ask about the message and payment behaviour.',
    'Hypothetical scenario · Not addressed',
  ],
  [
    'DealReady',
    'What still needs a decision?',
    'The budget and timeline are clear. Admin permissions and the stock policy still need review. Readiness and scope approval are independent.',
    'Sample assessment · Needs clarification',
  ],
  [
    'Project brief',
    'Storefront handover',
    'Product catalogue, cart, checkout and order tracking. Admin tools cover products and orders. Two revision rounds per phase. A seller dashboard and native apps are excluded.',
    'Sample draft · ₹80,000 · Eight-week target',
  ],
  [
    'ScopeDNA',
    'Review the exact changes',
    'Compare the original “unlimited revisions” request with the clarified draft. The example records two consolidated feedback rounds per phase.',
    'Draft history · Revision limits',
  ],
  [
    'MutualLock',
    'The same text for both parties',
    'In this sample both reviewers acknowledged version 1. Its text is frozen. A later change needs a separate review. No real approval takes place here.',
    'Illustration · Approved baseline v1',
  ],
  [
    'ScopeShield',
    'A seller dashboard is new work',
    '“Please let every seller upload products.” The original scope excludes seller dashboards. Model the change, attach an estimate and request approval before adding it.',
    'Example · 16 hours × ₹500 = ₹8,000 extra',
  ],
]
const picks = [
  [4, 'Project Time Machine', 'Trace the risk of endless revisions.'],
  [5, 'Dual Perspective AI', 'See two readings of “admin panel”.'],
  [6, 'Requirement Ripple Effect', 'Follow a change through checkout.'],
] as const
const extras = [
  [11, 'DealReady', ScanLine],
  [13, 'ScopeDNA', GitCompareArrows],
  [14, 'MutualLock', LockKeyhole],
  [15, 'ScopeShield', ShieldCheck],
] as const

export function SampleLab() {
  const [page, go] = useState(-1)
  const [name, title, body, note] = tour[page] || []
  return (
    <section className="lab" id="toolkit" aria-label="Feature guide">
      <div className="wrap">
        <div className="lab-heading">
          <h2>Inside a preflight</h2>
          <button className="text-link" onClick={() => go(0)}>
            Explore sample project <ArrowUpRight size={17} />
          </button>
        </div>
        <div className="lab-grid">
          {picks.map(([idx, tool, caption], i) => (
            <button key={tool} onClick={() => go(idx)} className={'lab-tile lab-' + i}>
              <div className="lab-drawing" aria-hidden="true">
                {i === 0 ? (
                  <svg viewBox="0 0 270 90">
                    <path
                      d="M12 77 C72 77 45 24 88 24 S128 65 163 65 S200 13 258 13"
                      strokeDasharray="4 4"
                    />
                    {[
                      [20, 76],
                      [89, 24],
                      [164, 64],
                      [251, 13],
                    ].map(([x, y], j) => (
                      <g key={x}>
                        <circle cx={x} cy={y} r={j === 1 ? 14 : 8} />
                        {j === 1 ? (
                          <text x={x - 2} y={y + 5}>
                            !
                          </text>
                        ) : null}
                      </g>
                    ))}
                  </svg>
                ) : i === 1 ? (
                  <div className="lab-pair">
                    <i>Reports</i>
                    <i>Orders</i>
                  </div>
                ) : (
                  <svg viewBox="0 0 230 90">
                    {[11, 45, 79].map((y, j) => (
                      <g key={j}>
                        <path
                          d={
                            'M26 45 C72 45 63 ' +
                            y +
                            ' 119 ' +
                            y +
                            ' S168 ' +
                            (90 - y) +
                            ' 204 ' +
                            (90 - y)
                          }
                        />
                        <circle r="6" cx="119" cy={y} />
                        <circle r="6" cx="204" cy={90 - y} />
                      </g>
                    ))}
                    <circle r="14" cx="26" cy="45" />
                  </svg>
                )}
              </div>
              <span>
                {tool}
                <ArrowUpRight size={18} />
              </span>
              <small>{caption}</small>
            </button>
          ))}
        </div>
        <div className="lab-more">
          <span>Sample tools</span>
          {extras.map(([id, t, Icon]) => (
            <button key={t} onClick={() => go(id)}>
              <Icon size={16} />
              {t}
            </button>
          ))}
        </div>
      </div>
      {page >= 0 && (
        <Modal title="Sample project" onClose={() => go(-1)}>
          <div className="tour">
            <span>Fictional clothing store · No AI calls</span>
            <progress aria-label="Sample tour" value={page + 1} max={tour.length} />
            <label>
              Explore a step
              <select value={page} onChange={(e) => go(+e.target.value)}>
                {tour.map(([n], i) => (
                  <option key={n} value={i}>
                    {i + 1}. {n}
                  </option>
                ))}
              </select>
            </label>
            <SwitchView id={page}>
              <div className="tour-sheet">
                <div className="technical">{name}</div>
                <h3>{title}</h3>
                <p>{body}</p>
                <strong>{note}</strong>
              </div>
            </SwitchView>
            <div className="actions">
              <button className="text-link" disabled={!page} onClick={() => go(page - 1)}>
                <ArrowLeft size={16} />
                Back
              </button>
              {page === tour.length - 1 ? (
                <>
                  <button className="icon" aria-label="Restart tour" onClick={() => go(0)}>
                    <RotateCcw size={17} />
                  </button>
                  <button className="btn" onClick={() => go(-1)}>
                    Finish <Check size={16} />
                  </button>
                </>
              ) : (
                <button className="btn" onClick={() => go(page + 1)}>
                  Next step <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
