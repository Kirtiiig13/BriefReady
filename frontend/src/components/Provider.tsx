import { useState, useCallback } from 'react'
import { Cable, History, ArrowUpRight, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useResource } from '../hooks/useResource'
import { preflight, message } from '../services/client'
import { route } from '../types/preflight'
import { Action, Modal } from './UI'

export function ProviderSettings() {
  const { data, error } = useResource(preflight.status)
  const [checking, set] = useState(false),
    [detail, show] = useState(''),
    [problem, fail] = useState('')
  async function check() {
    set(true)
    fail('')
    show('')
    try {
      const result = await preflight.check()
      show(
        (result.available
          ? 'Key accepted. Selected model is listed.'
          : 'Key accepted. Choose an available hosted chat model in the server configuration.') +
          ' Available IDs include ' +
          (result.models.slice(0, 20).join(', ') || 'none') +
          '. This checks model discovery only.',
      )
    } catch (e) {
      fail(message(e))
    } finally {
      set(false)
    }
  }
  return (
    <div>
      <Cable />
      <div className="provider-info">
        <h2>AI connection</h2>
        {data && (
          <p>
            {data.provider} · {data.model || 'Select a model'}
            <br />
            {data.problem || 'Configured on the server. Test the key without sending any project data.'}
          </p>
        )}
        {detail && <p role="status">{detail}</p>}
        {(error || problem) && (
          <p role="alert" className="problem">
            {error || problem}
          </p>
        )}
        <button disabled={checking} className="text-link mt-3" onClick={check}>
          {checking ? (
            <>
              <LoaderCircle size={16} className="animate-spin" />
              Checking…
            </>
          ) : (
            'Check AI connection'
          )}
        </button>
      </div>
    </div>
  )
}

export function Consent({
  busy,
  close,
  start,
  problem,
}: {
  busy: boolean
  close: () => void
  start: () => void
  problem: string
}) {
  const { data, error } = useResource(preflight.status)
  return (
    <Modal title="Run project preflight?" onClose={close}>
      <p>
        BriefReady will save your draft and send the request text and extracted topics to{' '}
        <b>{data?.provider || 'the configured AI provider'}</b>
        {data?.model ? ' (' + data.model + ')' : ''}. Only send information you have permission to
        share. Provider fees and retention rules may apply.
      </p>
      <p>
        This analysis uses {data?.model === 'test-fixture' ? 'automated test data' : 'live AI'}. A
        completed analysis for this version will be reused.
      </p>
      {(error || data?.problem || problem) && (
        <p className="problem" role="alert">
          {error || data?.problem || problem}
        </p>
      )}
      <div className="actions">
        <Action variant="outline" disabled={busy} onClick={close}>
          Keep editing
        </Action>
        <a
          className="text-link"
          href="/#demo"
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
        >
          Open sample demo
        </a>
        {data?.configured && (
          <Action onClick={start} disabled={busy}>
            {busy ? 'Starting…' : 'Save and analyse'}
            <ArrowUpRight size={16} />
          </Action>
        )}
      </div>
    </Modal>
  )
}

export function Previous({ project }: { project: string }) {
  const load = useCallback(() => preflight.history(project), [project])
  const { data, error, retry } = useResource(load)
  if (error)
    return (
      <button className="text-link mt-4" onClick={retry}>
        Retry analysis history
      </button>
    )
  if (!data?.length) return null
  return (
    <Link className="history-link" to={route(data[0])}>
      <History size={17} />
      View analysis history ({data.length})<ArrowUpRight size={16} />
    </Link>
  )
}
