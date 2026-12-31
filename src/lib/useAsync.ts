import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from './api'

/** Ambil data, tahan hasil lama saat memuat ulang, dan abaikan jawaban yang sudah usang. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true })
  const seq = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useCallback(load, deps)

  const reload = useCallback(async () => {
    const id = ++seq.current
    setState((s) => ({ data: s.data, loading: true }))
    try {
      const data = await stable()
      if (id === seq.current) setState({ data, loading: false })
    } catch (e) {
      if (id === seq.current) setState({ error: errorMessage(e), loading: false })
    }
  }, [stable])

  useEffect(() => {
    void reload()
    return () => void seq.current++
  }, [reload])

  return { ...state, reload }
}
