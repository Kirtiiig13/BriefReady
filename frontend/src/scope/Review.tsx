import { useState, useEffect } from 'react'
import { Brand, ThemeSwitch } from '../components/UI'
import { message, readResponse, unavailable } from '../services/client'
import { base, date, type Fields } from './model'
import { Btn, Box, Sections, Select } from './Common'
import '../styles/intelligence.css'
import '../styles/scope.css'
type Public = {
  version_id: string
  number: number
  sections: Fields
  expires_at: string
  status: string
  message: string
}
async function request(token: string, body?: object) {
  const res = await fetch(base + '/review/' + (body ? 'respond' : 'open'), {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
    signal: AbortSignal.timeout(95000),
  }).catch(() => {
    throw new Error(unavailable())
  })
  return readResponse<Public>(res)
}
export default function Review({ token }: { token: string }) {
  const [data, show] = useState<Public>(),
    [error, fail] = useState(''),
    [decision, set] = useState('Send feedback'),
    [busy, wait] = useState(false)
  useEffect(() => {
    if (!token) {
      fail('Reopen the private review link you received.')
      return
    }
    let live = true
    request(token)
      .then((x) => {
        if (live) show(x)
      })
      .catch((e) => {
        if (live) fail(message(e))
      })
    return () => {
      live = false
    }
  }, [token])
  const done = data && ['Mutually approved', 'changes requested'].includes(data.status)
  return (
    <main className="br sc sc-review" id="main">
      <header className="br-tools">
        <Brand />
        <ThemeSwitch />
      </header>
      {data ? (
        <>
          <span className="technical">Private scope review / v{data.number}</span>
          <h1>{data.sections['Project title']}</h1>
          <div className="br-tools">
            <strong role="status">{data.status}</strong>
            <small>Link expires {date(data.expires_at)}</small>
          </div>
          {data.message && <p className="sc-sign">{data.message}</p>}
          <Box>
            {data.sections['Open decisions'] && (
              <p className="notice">{data.sections['Open decisions']}</p>
            )}
            <Sections data={data.sections} />
          </Box>
          {!done && (
            <Box label="Your decision">
              <p>
                This records your response to version {data.number} only. Names are self-reported. Scope
                acknowledgement does not verify identity or provide a certified signature.
              </p>
              <form
                className="sc-stack"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (busy) return
                  wait(true)
                  fail('')
                  const v = Object.fromEntries(new FormData(e.currentTarget))
                  try {
                    const updated = await request(token, {
                      version_id: data.version_id,
                      decision:
                        decision === 'Approve scope'
                          ? 'accept'
                          : decision === 'Send feedback'
                            ? 'feedback'
                            : 'changes',
                      actor: v.actor,
                      feedback: v.feedback,
                      confirm: !!v.confirm,
                    })
                    show(updated)
                    window.scrollTo(0, 0)
                  } catch (err) {
                    fail(message(err))
                  } finally {
                    wait(false)
                  }
                }}
              >
                <label>
                  Your name
                  <input name="actor" maxLength={100} required autoComplete="name" />
                </label>
                <Select
                  label="Response"
                  value={decision}
                  change={set}
                  values={['Send feedback', 'Request changes', 'Approve scope']}
                />
                <label>
                  Feedback
                  <textarea
                    name="feedback"
                    maxLength={3000}
                    required={decision !== 'Approve scope'}
                    rows={4}
                  />
                </label>
                {decision === 'Approve scope' && (
                  <label>
                    <input name="confirm" type="checkbox" required /> I have reviewed and approve the
                    exact scope shown for version {data.number}.
                  </label>
                )}
                <Btn primary disabled={busy} type="submit">
                  {busy ? 'Sending…' : decision}
                </Btn>
              </form>
            </Box>
          )}
        </>
      ) : (
        !error && <p role="status">Opening the shared version…</p>
      )}
      {error && (
        <div className="notice" role="alert">
          {error} Ask the sender for a new link if needed.
        </div>
      )}
    </main>
  )
}
