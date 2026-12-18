import { useEffect, useState } from 'react'
import { API_URL } from '../../lib/api/client'

const RELEASE =
  'https://api.github.com/repos/Harmonia-EIP/Harmonia-App/releases/latest'

export type Live<T> =
  { state: 'loading' | 'failed' } | { state: 'ok'; value: T }

/** Temps de réponse de l'API et dernière version du plugin, lus à l'ouverture. */
export function useLive() {
  const [api, setApi] = useState<Live<number>>({ state: 'loading' })
  const [release, setRelease] = useState<
    Live<{ tag: string; date: string; url: string }>
  >({ state: 'loading' })

  useEffect(() => {
    const stop = new AbortController()
    const timer = window.setTimeout(() => stop.abort(), 10_000)
    const ping = async () => {
      const start = performance.now()
      const response = await fetch(`${API_URL}/health`, {
        signal: stop.signal,
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(String(response.status))
      return performance.now() - start
    }
    let mounted = true
    // Le premier appel ouvre la connexion : c'est le second qu'on affiche
    ping()
      .then(ping)
      .then((ms) => mounted && setApi({ state: 'ok', value: ms }))
      .catch(() => mounted && setApi({ state: 'failed' }))
    fetch(RELEASE, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(
        (r: { tag_name: string; published_at: string; html_url: string }) =>
          mounted &&
          setRelease({
            state: 'ok',
            value: {
              tag: r.tag_name.replace(/^v/, ''),
              date: r.published_at.slice(0, 10),
              url: r.html_url,
            },
          }),
      )
      .catch(() => mounted && setRelease({ state: 'failed' }))
    return () => {
      mounted = false
      window.clearTimeout(timer)
      stop.abort()
    }
  }, [])

  return { api, release }
}
