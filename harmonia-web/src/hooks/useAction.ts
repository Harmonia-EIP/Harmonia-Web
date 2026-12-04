import { useCallback, useRef, useState } from 'react'

export type Notice = { kind: 'ok' | 'error'; text: string } | null

const defaultMessage = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong.'

/**
 * Exécute une action async en gérant "en cours" + message de succès/erreur.
 * `toMessage` transforme l'erreur en texte (ex. selon l'error_code de l'API).
 */
export function useAction(toMessage: (e: unknown) => string = defaultMessage) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  // Verrou synchrone : `busy` (state) ne change qu'au rendu suivant, donc deux
  // clics rapides dans le même rendu passeraient tous les deux sans ce ref.
  const running = useRef(false)

  const run = useCallback(
    async (fn: () => Promise<string | void>) => {
      if (running.current) return
      running.current = true
      setBusy(true)
      setNotice(null)
      try {
        const message = await fn()
        if (message) setNotice({ kind: 'ok', text: message })
      } catch (e) {
        setNotice({ kind: 'error', text: toMessage(e) })
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [toMessage],
  )

  return { busy, notice, setNotice, run }
}
