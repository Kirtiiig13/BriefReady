import { useEffect, useState } from 'react'
import { message } from '../services/client'

export function useResource<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    setError('')
    load()
      .then((row) => {
        if (current) setData(row)
      })
      .catch((e) => {
        if (current) setError(message(e))
      })
    return () => {
      current = false
    }
  }, [load, attempt])
  return { data, setData, error, retry: () => setAttempt((n) => n + 1) }
}
