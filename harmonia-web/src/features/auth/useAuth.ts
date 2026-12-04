import { useCallback, useEffect, useState } from 'react'
import * as api from '../../lib/api/account'
import { ApiError } from '../../lib/api/client'
import { syncServerPrefs } from '../../lib/preferences'

const STORAGE_KEY = 'harmonia.session'

type Session = { token: string; profile: api.Profile }

function load(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function save(session: Session | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* stockage indisponible : la session ne survivra pas au rechargement */
  }
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(load)
  // Rôle du compte (ADMIN / STAFF voient la modération). Pas persisté :
  // relu à chaque chargement pour ne jamais faire confiance au stockage local.
  const [role, setRole] = useState<api.Role>('USER')

  const signOut = useCallback(() => {
    save(null)
    setSession(null)
    setRole('USER')
  }, [])

  /** Remplace le token (ex. après un changement de mot de passe). */
  const setToken = useCallback((token: string) => {
    setSession((prev) => {
      if (!prev) return prev
      const next = { ...prev, token }
      save(next)
      return next
    })
  }, [])

  const setProfile = useCallback((profile: api.Profile) => {
    setSession((prev) => {
      if (!prev) return prev
      const next = { ...prev, profile }
      save(next)
      return next
    })
  }, [])

  const startSession = useCallback(async (token: string) => {
    const account = await api.getAccount(token)
    syncServerPrefs(account)
    const next = { token, profile: api.toProfile(account) }
    save(next)
    setSession(next)
  }, [])

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const { token } = await api.signIn(identifier, password)
      await startSession(token)
    },
    [startSession],
  )

  const signUp = useCallback(
    async (body: api.SignUpBody) => {
      const { token } = await api.signUp(body)
      await startSession(token)
    },
    [startSession],
  )

  // Au chargement : rafraîchit le profil, et déconnecte si le token est refusé.
  const token = session?.token
  const userId = session?.profile.id
  useEffect(() => {
    if (!token || userId === undefined) return
    let cancelled = false
    api
      .getRole(token, userId)
      .then((r) => {
        if (!cancelled) setRole(r)
      })
      .catch(() => {
        if (!cancelled) setRole('USER')
      })
    return () => {
      cancelled = true
    }
  }, [token, userId])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    api
      .getAccount(token)
      .then((account) => {
        if (cancelled) return
        // Palette partagée avec le plugin : on suit ses changements
        syncServerPrefs(account)
        setProfile(api.toProfile(account))
      })
      .catch((e) => {
        const dead = e instanceof ApiError && [401, 403, 404].includes(e.status)
        if (!cancelled && dead) signOut()
      })
    return () => {
      cancelled = true
    }
  }, [token, setProfile, signOut])

  return {
    session,
    profile: session?.profile ?? null,
    role: session ? role : 'USER',
    isModerator: Boolean(session) && (role === 'ADMIN' || role === 'STAFF'),
    signIn,
    signUp,
    signOut,
    setProfile,
    setToken,
  }
}
