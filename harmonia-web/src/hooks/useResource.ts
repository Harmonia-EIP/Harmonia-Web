import { useCallback, useEffect, useRef, useState } from 'react'

export type Resource<T> = {
  data: T | null
  error: unknown
  loading: boolean
  /** Recharge depuis le serveur. */
  reload: () => Promise<void>
  /** Remplace la donnée locale (ex. avec la réponse d'une action). */
  setData: (update: T | null | ((prev: T | null) => T | null)) => void
}

export type ResourceOptions = {
  /**
   * Recharge (sans vider l'affichage) quand l'onglet redevient visible ou que
   * la fenêtre reprend le focus. Pour les listes modifiées ailleurs, par
   * exemple « My presets » quand on enregistre un preset depuis le plugin.
   */
  refreshOnFocus?: boolean
}

/** Pas plus d'un rechargement « au retour sur l'onglet » toutes les 2 s. */
const FOCUS_REFRESH_MIN_MS = 2000

/**
 * Charge une ressource et la recharge quand `key` change. Les réponses
 * arrivées après un changement de clé (ou un démontage) sont ignorées.
 */
export function useResource<T>(
  load: (() => Promise<T>) | null,
  key: string,
  options: ResourceOptions = {},
): Resource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(Boolean(load))
  const loadRef = useRef(load)
  const version = useRef(0)

  useEffect(() => {
    loadRef.current = load
  })

  const run = useCallback(async (resetData: boolean) => {
    const fn = loadRef.current
    const v = ++version.current
    if (!fn) {
      setLoading(false)
      return
    }
    if (resetData) setData(null)
    setLoading(true)
    setError(null)
    try {
      const result = await fn()
      if (v === version.current) setData(result)
    } catch (e) {
      if (v === version.current) setError(e)
    } finally {
      if (v === version.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const counter = version
    // Chargement asynchrone : les setState arrivent après le rendu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void run(true)
    return () => {
      // Invalide la requête en cours (changement de clé ou démontage)
      counter.current++
    }
  }, [key, run])

  const reload = useCallback(() => run(false), [run])

  const { refreshOnFocus = false } = options
  const lastFocusRefresh = useRef(0)

  useEffect(() => {
    if (!refreshOnFocus) return

    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      const now = Date.now()
      if (now - lastFocusRefresh.current < FOCUS_REFRESH_MIN_MS) return
      lastFocusRefresh.current = now
      void run(false)
    }

    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [refreshOnFocus, run])

  return { data, error, loading, reload, setData }
}
