import { useCallback, useRef, useState } from 'react'

export type Notice = { kind: 'ok' | 'error'; text: string } | null

/** Exécute une action async en gérant "en cours" + message de succès/erreur. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  // Verrou synchrone : `busy` (state) ne change qu'au rendu suivant, donc deux
  // clics rapides dans le même rendu passeraient tous les deux sans ce ref.
  const running = useRef(false)

  const run = useCallback(async (fn: () => Promise<string | void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setNotice(null)
    try {
      const message = await fn()
      if (message) setNotice({ kind: 'ok', text: message })
    } catch (e) {
      setNotice({
        kind: 'error',
        text: e instanceof Error ? e.message : 'Something went wrong.',
      })
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])

  return { busy, notice, setNotice, run }
}
