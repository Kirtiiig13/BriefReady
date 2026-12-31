import { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { Check, LockKeyholeOpen, LockKeyhole, Copy, ArrowRight } from 'lucide-react'
import { api, message } from '../services/client'
import { type Desk, type Fields, type Version, base, date, priorities, url } from './model'
import { Box, Btn, Sections, Select, Log } from './Common'
const fixed = [
  'Open decisions',
  'Project title',
  'Confirmed requirements',
  'Unresolved questions',
  'Pending information',
]
function Capture({ desk: d }: { desk: Desk }) {
  const { preview, versions } = d.data
  const [omit, set] = useState<string[]>([]),
    [extras, add] = useState<Fields>({}),
    [rank, edit] = useState<Fields>({})
  const bad = d.run.brief?.needs_update
  if (bad)
    return (
      <Box>
        <p>Decisions changed. Regenerate the brief before saving this version.</p>
        <Btn onClick={() => d.go('brief')}>Open project brief</Btn>
      </Box>
    )
  return (
    <Box label="Save a scope version">
      <form
        className="sc-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const values = Object.fromEntries(new FormData(e.currentTarget))
          const result = await d.send(
            '/versions',
            { ...values, omit, extras, priorities: rank, parent: versions[0]?.id || '', confirm: true },
            'POST',
            'Version saved',
          )
          if (result) d.go('lock', result.id)
        }}
      >
        <div className="sc-pair">
          <label>
            Prepared by
            <input required name="actor" maxLength={100} />
          </label>
          <label>
            Version description
            <input required name="reason" placeholder="What changed?" maxLength={600} />
          </label>
        </div>
        <details>
          <summary>Set requirement priorities</summary>
          {d.data.facts
            .filter((f) => f.category !== 'suggested')
            .map((f) => (
              <Select
                key={f.id}
                label={f.text}
                value={rank[f.id] || 'Inherit'}
                values={['Inherit', ...priorities]}
                change={(v) => {
                  const copy = { ...rank }
                  if (v === 'Inherit') delete copy[f.id]
                  else copy[f.id] = v
                  edit(copy)
                }}
              />
            ))}
        </details>
        <details>
          <summary>Choose client-facing sections</summary>
          <p>
            Client review includes all checked sections. Private notes, suggested items and unagreed
            owners are excluded. Check edited text for confidential details.
          </p>
          {Object.keys(preview).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!omit.includes(k)}
                disabled={fixed.includes(k)}
                onChange={(e) => set(e.target.checked ? omit.filter((v) => v !== k) : [...omit, k])}
              />{' '}
              {k}
            </label>
          ))}
          {['Exclusions', 'Technical constraints', 'Agreed risk mitigation'].map((k) => (
            <label key={k}>
              {k} (optional)
              <textarea
                maxLength={4000}
                value={extras[k] || ''}
                onChange={(e) => add({ ...extras, [k]: e.target.value })}
              />
            </label>
          ))}
        </details>
        <details>
          <summary>Preview selected sections</summary>
          <Sections
            data={Object.fromEntries(
              Object.entries({ ...preview, ...extras }).filter(([k, v]) => v && !omit.includes(k)),
            )}
          />
        </details>
        <label>
          <input type="checkbox" required /> I reviewed the selected sections for sharing. A new version
          replaces open links and requires fresh approval.
        </label>
        <Btn primary type="submit" disabled={d.busy || d.run.outdated}>
          Save version
        </Btn>
      </form>
    </Box>
  )
}
type Diff = { group: string; key: string; kind: string; before: unknown; after: unknown }
const readable = (s: unknown) =>
  s == null ? '—' : typeof s === 'string' ? s : JSON.stringify(s, null, 2)
function Compare({ desk: d }: { desk: Desk }) {
  const versions = d.data.versions
  const [a, left] = useState(versions[1].id),
    [b, right] = useState(versions[0].id),
    [rows, show] = useState<Diff[]>(),
    [search, find] = useState(''),
    [group, select] = useState('All'),
    [kind, filter] = useState('All'),
    [error, fail] = useState(''),
    [split, toggle] = useState(true)
  useEffect(() => {
    let live = true
    fail('')
    show(undefined)
    select('All')
    api<{ changes: Diff[] }>(url(d.run) + '/compare?left=' + a + '&right=' + b)
      .then((r) => {
        if (live) show(r.changes)
      })
      .catch((e) => {
        if (live) fail(message(e))
      })
    return () => {
      live = false
    }
  }, [a, b, d.run.id])
  const visible = rows?.filter(
    (x) =>
      (kind === 'All' || x.kind === kind) &&
      (group === 'All' || x.group === group) &&
      JSON.stringify(x).toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <Box label="Compare versions">
      <div className="sc-pair">
        {[a, b].map((id, i) => (
          <label key={i}>
            {i ? 'After' : 'Before'}
            <select value={id} onChange={(e) => (i ? right : left)(e.target.value)}>
              {versions.map((v) => (
                <option value={v.id} key={v.id}>
                  v{v.number} · {v.reason}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows ? (
        <p role="status">Comparing snapshots…</p>
      ) : (
        <>
          <div className="br-row">
            <Select
              label="Section"
              value={group}
              values={['All', ...rows.map((x) => x.group)]}
              change={select}
            />
            <Select
              label="Changes"
              value={kind}
              values={['All', 'added', 'modified', 'removed']}
              change={filter}
            />
            <label>
              Search differences
              <input type="search" value={search} onChange={(e) => find(e.target.value)} />
            </label>
            <Btn onClick={() => toggle(!split)}>{split ? 'Unified view' : 'Side by side'}</Btn>
          </div>
          <b>{visible?.length} matching differences</b>
          {visible?.map((x, i) => (
            <motion.div
              className="sc-diff"
              key={i + group + x.key}
              initial={{ opacity: 0.5 }}
              animate={{ opacity: 1 }}
            >
              <small>
                {x.group} · {x.kind} · {x.key}
              </small>
              <div className={split ? 'sc-pair' : ''}>
                <div>− {readable(x.before)}</div>
                <div>+ {readable(x.after)}</div>
              </div>
            </motion.div>
          ))}
        </>
      )}
    </Box>
  )
}
function Lock({ desk: d, v }: { desk: Desk; v: Version }) {
  const [token, save] = useState(''),
    [copied, set] = useState(false),
    [hours, expire] = useState('')
  const href = location.origin + '/review#' + token
  const path = '/versions/' + v.id
  const free = v.current && !v.locked && v.status !== 'Changes requested' && !d.run.outdated
  return (
    <Box>
      <div className="br-tools">
        <span className="technical">
          {v.locked ? <LockKeyhole size={16} /> : <LockKeyholeOpen size={16} />}
          Scope v{v.number} · {v.status}
        </span>
        <Btn onClick={d.refresh}>Refresh status</Btn>
      </div>
      <div className={'sc-pair approval-pair ' + (v.locked ? 'sealed' : '')}>
        {['Freelancer', 'Client'].map((role, i) => (
          <motion.div
            className="sc-sign"
            key={role + !!v.approvals[i]}
            initial={{ opacity: 0.55, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <b>
              {v.approvals[i] ? <Check size={18} /> : i + 1} {role}
            </b>
            <small>
              {v.approvals[i]
                ? v.approvals[i].actor + ' · ' + date(v.approvals[i].created_at)
                : 'Awaiting approval'}
            </small>
          </motion.div>
        ))}
      </div>
      <div className="sc-track" aria-label={v.approvals.length + ' of 2 approvals'}>
        <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: v.approvals.length / 2 }} />
      </div>
      {v.locked && (
        <div key={v.id} className="seal" role="status">
          <LockKeyhole size={19} /> Both parties approved scope v{v.number}
        </div>
      )}
      <p>
        Both participants review the same frozen text. Names are self-reported. This is a scope
        acknowledgement only. It does not verify identity or provide a certified electronic signature.
      </p>
      <details open>
        <summary>Client-facing scope · v{v.number}</summary>
        <Sections data={v.shared} />
      </details>
      {free && !v.approvals.length && (
        <form
          className="sc-stack"
          onSubmit={(e) => {
            e.preventDefault()
            void d.send(
              path + '/approve',
              { actor: new FormData(e.currentTarget).get('actor'), confirm: true },
              'POST',
              'Freelancer approval recorded',
            )
          }}
        >
          <label>
            Freelancer name
            <input name="actor" required maxLength={100} />
          </label>
          <label>
            <input type="checkbox" required /> I approve the exact text of version {v.number} for client
            review.
          </label>
          <Btn primary disabled={d.busy} type="submit">
            Approve as freelancer
          </Btn>
        </form>
      )}
      {free && !!v.approvals.length && (
        <>
          <p>
            Anyone with this private link can respond. A new link closes the previous one.{' '}
            {location.protocol === 'https:'
              ? 'Send it only to the intended reviewer.'
              : 'On localhost, use an incognito window on this laptop.'}
          </p>
          <form
            className="br-row"
            onSubmit={async (e) => {
              e.preventDefault()
              const result = await d.send(
                path + '/links',
                { hours: hours ? Number(hours) : null },
                'POST',
                'Link issued',
              )
              if (result?.token) {
                save(result.token)
                set(false)
              }
            }}
          >
            <label>
              Expiry in hours
              <input
                type="number"
                min={1}
                max={168}
                value={hours}
                placeholder="Server default"
                onChange={(e) => expire(e.target.value)}
              />
            </label>
            <Btn primary disabled={d.busy} type="submit">
              Generate review link
            </Btn>
          </form>
          {token && v.links[0]?.state === 'active' && (
            <div className="sc-stack">
              <label>
                Private review link
                <input readOnly value={href} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <Btn
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(href)
                    set(true)
                  } catch {
                    window.prompt('Copy this link', href)
                  }
                }}
              >
                <Copy size={16} />
                {copied ? 'Copied' : 'Copy link'}
              </Btn>
              <small>Copy now. The token disappears when you leave this screen.</small>
            </div>
          )}
        </>
      )}
      {v.links.map((l) => (
        <div key={l.id} className="br-tools">
          <small>
            {l.state} · expires {date(l.expires_at)}
          </small>
          {l.state === 'active' && (
            <Btn
              disabled={d.busy}
              onClick={() =>
                window.confirm('Revoke this link? Anyone using it will lose review access.') &&
                d.send('/links/' + l.id + '/revoke', {}).then(() => save(''))
              }
            >
              Revoke link
            </Btn>
          )}
        </div>
      ))}
      {v.locked ? (
        <div className="br-row">
          {['pdf', 'md'].map((f) => (
            <a
              key={f}
              className="br-button sc-solid"
              download
              href={base + '/projects' + url(d.run) + path + '/export?format=' + f}
            >
              Export approved {f === 'md' ? 'Markdown' : 'PDF'}
            </a>
          ))}
          <Btn onClick={() => d.go('shield')}>
            Check a change <ArrowRight size={16} />
          </Btn>
        </div>
      ) : (
        !free && <Btn onClick={() => d.go('versions')}>Prepare a new version</Btn>
      )}
      <Log events={v.events} />
    </Box>
  )
}
export default function Versions({ desk: d, lock }: { desk: Desk; lock: boolean }) {
  const list = d.data.versions
  const [id, pick] = useState(d.target),
    v = list.find((v) => v.id === id) || list[0]
  return (
    <>
      {!lock && <Capture desk={d} />}
      {!!list.length ? (
        <>
          <div className="sc-rail">
            {list.map((x) => (
              <motion.button
                layout="position"
                type="button"
                aria-pressed={v.id === x.id}
                key={x.id}
                onClick={() => pick(x.id)}
              >
                <strong>
                  v{x.number} · {x.origin}
                </strong>
                <small>
                  {x.reason} · {x.actor}
                </small>
                <small>
                  {date(x.created_at)} · {x.status}
                </small>
              </motion.button>
            ))}
          </div>
          {lock ? (
            <Lock desk={d} key={v.id} v={v} />
          ) : (
            <>
              <Box>
                <div className="br-tools">
                  <b>
                    v{v.number} · brief revision {v.snapshot.revision}
                  </b>
                  <Btn primary onClick={() => d.go('lock', v.id)}>
                    Review in MutualLock
                  </Btn>
                </div>
                <details>
                  <summary>Snapshot and source</summary>
                  <blockquote>{v.snapshot.source}</blockquote>
                  <Sections data={v.shared} />
                </details>
                <details key={v.id}>
                  <summary>Restore as a new draft</summary>
                  <form
                    className="sc-stack"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      const res = await d.send(
                        '/versions/' + v.id + '/restore',
                        { actor: new FormData(e.currentTarget).get('actor'), confirm: true },
                        'POST',
                        'Restored as a new draft',
                      )
                      if (res) pick(res.id)
                    }}
                  >
                    <label>
                      Restored by
                      <input name="actor" required maxLength={100} />
                    </label>
                    <label>
                      <input type="checkbox" required /> Restore this snapshot and its brief. Preserve
                      all versions and the original interview. Reassess the new draft.
                    </label>
                    <Btn disabled={d.busy || d.run.outdated} type="submit">
                      Restore v{v.number}
                    </Btn>
                  </form>
                </details>
              </Box>
              {list.length > 1 && <Compare key={list[0].id} desk={d} />}
            </>
          )}
        </>
      ) : lock ? (
        <Box label="No saved version yet">
          <p>Choose exactly which sections the client will see in ScopeDNA.</p>
          <Btn onClick={() => d.go('versions')}>Prepare first version</Btn>
        </Box>
      ) : (
        <p>Save two versions to see their differences.</p>
      )}
    </>
  )
}
