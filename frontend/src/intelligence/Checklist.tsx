import { useState, useEffect } from 'react'
import { Plus, ListChecks, X } from 'lucide-react'
import type { Analysis } from '../types/preflight'
import { api, endpoint, message } from '../services/client'
type Item = { label: string; done: boolean }
type List = { revision: number; items: Item[] }
export default function Checklist({ run }: { run: Analysis }) {
  const [data, set] = useState<List>(),
    [error, fail] = useState(''),
    [draft, type] = useState(''),
    [saving, wait] = useState(false),
    [retry, reload] = useState(0)
  const url = endpoint(run) + '/deliverables'
  useEffect(() => {
    let alive = true
    fail('')
    api<List>(url)
      .then((v) => {
        if (alive) set(v)
      })
      .catch((e) => {
        if (alive) fail(message(e))
      })
    return () => {
      alive = false
    }
  }, [url, retry, run.sequence])
  async function save(items: Item[]) {
    if (!data || saving || run.outdated) return
    const previous = data
    set({ ...data, items })
    wait(true)
    fail('')
    try {
      set(await api<List>(url, 'PATCH', { items, revision: data.revision, sequence: run.sequence }))
      if (items.length > data.items.length) type('')
    } catch (e) {
      set(previous)
      fail(message(e))
    } finally {
      wait(false)
    }
  }
  const read = run.outdated || saving
  return (
    <details className="panel br-check">
      <summary>
        <ListChecks size={20} /> Deliverables checklist{' '}
        <span>{data ? data.items.filter((i) => i.done).length + ' / ' + data.items.length : '…'}</span>
      </summary>
      <p>Private completion tracker. Checking an item never confirms client scope or changes exports.</p>
      {error && (
        <div className="notice" role="alert">
          {error}
          <button onClick={() => reload((i) => i + 1)}>Reload</button>
        </div>
      )}
      {data && (
        <>
          {data.items.map((v, i) => (
            <div key={i} className="br-task">
              <label>
                <input
                  type="checkbox"
                  checked={v.done}
                  disabled={read}
                  onChange={() =>
                    save(data.items.map((a, j) => (i === j ? { ...a, done: !a.done } : a)))
                  }
                />
                <span>{v.label}</span>
              </label>
              <button
                className="icon"
                disabled={read}
                aria-label={'Remove task ' + (i + 1)}
                onClick={() => {
                  if (window.confirm('Remove this checklist item?'))
                    void save(data.items.filter((_, j) => j !== i))
                }}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          {!run.outdated && (
            <form
              className="br-task"
              onSubmit={(e) => {
                e.preventDefault()
                if (draft.trim()) void save([...data.items, { label: draft.trim(), done: false }])
              }}
            >
              <input
                aria-label="New deliverable"
                maxLength={300}
                placeholder="Add a deliverable"
                value={draft}
                onChange={(e) => type(e.target.value)}
              />
              <button className="text-link" disabled={read || !draft.trim()}>
                <Plus size={16} /> Add
              </button>
            </form>
          )}
        </>
      )}
    </details>
  )
}
