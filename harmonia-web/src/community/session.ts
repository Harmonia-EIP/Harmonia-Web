import { createContext, useContext } from 'react'
import type { Profile } from '../components/accountApi'

export type Toast = { kind: 'ok' | 'error'; text: string }

/** Ce dont les pages communautaires ont besoin sur la session. */
export type CommunitySession = {
  token: string | null
  me: Profile | null
  /** ADMIN ou STAFF : boutons de modération. */
  isModerator: boolean
  /** Ouvre la modale de connexion (visiteur qui veut noter, commenter…). */
  requestSignIn: () => void
  /** Message court en bas d'écran. */
  toast: (toast: Toast) => void
}

export const CommunityContext = createContext<CommunitySession>({
  token: null,
  me: null,
  isModerator: false,
  requestSignIn: () => {},
  toast: () => {},
})

export function useCommunity() {
  return useContext(CommunityContext)
}
