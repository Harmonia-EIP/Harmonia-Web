import { useEffect, useRef, useState } from 'react'
import * as api from '../api'

/**
 * Paramètres d'un preset de la galerie, pour dessiner l'onde de sa cassette.
 * La liste de la galerie ne les contient pas : on lit la page du preset
 * (publique, il est publié), seulement quand la cassette arrive à l'écran.
 * Gardés en mémoire pour la session : revenir sur la galerie ne relit rien.
 */
const cache = new Map<number, Promise<Record<string, number> | null>>()

function load(token: string | null, id: number) {
  let pending = cache.get(id)
  if (!pending) {
    pending = api
      .getPreset(token, id)
      .then((p) => p.parameters)
      .catch(() => {
        cache.delete(id) // erreur passagère : on réessaiera plus tard
        return null
      })
    cache.set(id, pending)
  }
  return pending
}

/** Vide le cache (tests). */
export function clearParametersCache() {
  cache.clear()
}

export function usePresetParameters<T extends Element>(
  token: string | null,
  id: number,
) {
  const ref = useRef<T>(null)
  const [parameters, setParameters] = useState<Record<string, number> | null>(
    null,
  )

  useEffect(() => {
    const el = ref.current
    let alive = true
    const start = () => {
      void load(token, id).then((p) => {
        if (alive && p) setParameters(p)
      })
    }

    // Pas d'IntersectionObserver (vieux navigateur, tests) : tout de suite
    if (!el || typeof IntersectionObserver === 'undefined') {
      start()
      return () => {
        alive = false
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          start()
        }
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => {
      alive = false
      io.disconnect()
    }
  }, [token, id])

  return { ref, parameters }
}
