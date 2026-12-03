/**
 * Appels de l'API pour le compte : connexion, inscription, profil, palette,
 * avatar, historique. Si les routes du backend diffèrent, ajuste ROUTES.
 */
import { ApiError, request } from './client'

export const ROUTES = {
  signin: '/auth/signin', // POST { identifier, password }
  signup: '/auth/signup', // POST { first_name, last_name, username, email, password }
  me: '/profile/me', // GET
  updateProfile: '/profile/me', // PATCH { first_name?, last_name?, username? }
  updateEmail: '/profile/me/email', // PUT { current_password, new_email }
  updatePassword: '/profile/me/password', // PUT { current_password, new_password }
  avatar: '/profile/me/avatar', // POST (multipart, champ "file") / DELETE
  history: '/profile/me/history', // DELETE (tout) ; DELETE /{id} (une entrée)
} as const

export type Profile = {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  avatar_url: string | null
}

export type HistoryEntry = {
  id: number
  name: string
  type: string
  parameters: unknown // objet { paramètre: valeur } (ou chaîne JSON)
  /** Modèle IA utilisé (null pour les anciennes entrées / modèle par défaut). */
  model_id?: string | null
  model_name?: string | null
  created_at: string
  last_used_at: string | null
}

export type PaletteColor = { id: number; color: string }

/** Info-bulles : tout, paramètres audio seuls, header / interface seuls, aucune. */
export type TooltipMode = 'all' | 'audio' | 'header' | 'none'

/** Profil complet renvoyé par GET /profile/me (avec historique et palette). */
export type Account = Profile & {
  created_at: string
  palette: PaletteColor[]
  last_color_id: number | null
  /** Mode d'info-bulles partagé avec le plugin (null : backend sans le champ) */
  tooltip_mode: string | null
  history: HistoryEntry[]
}

export type ProfileChanges = Partial<
  Pick<Profile, 'first_name' | 'last_name' | 'username'>
>

export type SignUpBody = {
  first_name: string
  last_name: string
  username: string
  email: string
  password: string
}

/** Récupère le token même si le backend le nomme autrement. */
function pickToken(r: unknown): string {
  const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
  const t = o.token ?? o.access_token ?? o.accessToken
  if (typeof t !== 'string' || !t) {
    throw new ApiError(
      500,
      'Unexpected server response (no token). Check VITE_API_URL and the sign-in route.',
    )
  }
  return t
}

function assertProfile(p: unknown): asserts p is Profile {
  if (!p || typeof p !== 'object' || !('username' in p)) {
    throw new ApiError(
      500,
      'Unexpected server response (profile). Check VITE_API_URL and the /profile/me route.',
    )
  }
}

export async function signIn(identifier: string, password: string) {
  const data = await request<unknown>(ROUTES.signin, {
    method: 'POST',
    json: { identifier, password },
  })
  return { token: pickToken(data) }
}

export async function signUp(body: SignUpBody) {
  const data = await request<unknown>(ROUTES.signup, {
    method: 'POST',
    json: body,
  })
  return { token: pickToken(data) }
}

/** Réduit un profil complet à la partie légère gardée en session. */
export function toProfile(p: Profile): Profile {
  return {
    id: p.id,
    first_name: p.first_name ?? '',
    last_name: p.last_name ?? '',
    username: p.username,
    email: p.email,
    avatar_url: p.avatar_url ?? null,
  }
}

export async function getProfile(token: string): Promise<Profile> {
  const p = await request<unknown>(ROUTES.me, { token })
  assertProfile(p)
  return toProfile(p)
}

export async function getAccount(token: string): Promise<Account> {
  const raw = await request<unknown>(ROUTES.me, { token })
  assertProfile(raw)
  const p = raw as Account
  return {
    ...toProfile(p),
    created_at: p.created_at,
    palette: p.palette ?? [],
    last_color_id: p.last_color_id ?? null,
    tooltip_mode: p.tooltip_mode ?? null,
    history: p.history ?? [],
  }
}

export const updateProfile = (token: string, changes: ProfileChanges) =>
  request<unknown>(ROUTES.updateProfile, {
    method: 'PATCH',
    token,
    json: changes,
  })

export const updateEmail = (
  token: string,
  body: { current_password: string; new_email: string },
) => request<unknown>(ROUTES.updateEmail, { method: 'PUT', token, json: body })

/** Renvoie le nouveau token : l'ancien est révoqué par le backend. */
export async function updatePassword(
  token: string,
  body: { current_password: string; new_password: string },
): Promise<{ token: string | null }> {
  const data = await request<unknown>(ROUTES.updatePassword, {
    method: 'PUT',
    token,
    json: body,
  })
  const o = (data && typeof data === 'object' ? data : {}) as Record<
    string,
    unknown
  >
  return { token: typeof o.token === 'string' && o.token ? o.token : null }
}

export type Role = 'ADMIN' | 'STAFF' | 'USER'

/** Rôle du compte connecté (GET /profile/{id} : autorisé sur son propre id). */
export async function getRole(token: string, userId: number): Promise<Role> {
  const data = await request<{ role?: string | null }>(`/profile/${userId}`, {
    token,
  })
  return data?.role === 'ADMIN' || data?.role === 'STAFF' ? data.role : 'USER'
}

/**
 * Réglages du compte partagés avec le plugin : palette, couleur sélectionnée,
 * mode d'info-bulles (PUT /profile/{id}/palette : au moins un champ).
 */
export const updatePalette = (
  token: string,
  userId: number,
  body: {
    colors?: PaletteColor[]
    last_color_id?: number
    tooltip_mode?: TooltipMode
  },
) =>
  request<{
    palette: PaletteColor[]
    last_color_id: number
    tooltip_mode?: TooltipMode
  }>(`/profile/${userId}/palette`, { method: 'PUT', token, json: body })

export function uploadAvatar(token: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<unknown>(ROUTES.avatar, { method: 'POST', token, form })
}

export const deleteAvatar = (token: string) =>
  request<unknown>(ROUTES.avatar, { method: 'DELETE', token })

export const deleteHistoryEntry = (token: string, id: number) =>
  request<unknown>(`${ROUTES.history}/${id}`, { method: 'DELETE', token })

export const clearHistory = (token: string) =>
  request<unknown>(ROUTES.history, { method: 'DELETE', token })
