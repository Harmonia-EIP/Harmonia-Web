/**
 * Client HTTP commun à toutes les fonctionnalités : `request`, `ApiError`,
 * fin de session. Les appels eux-mêmes sont dans l'`api.ts` de chaque
 * fonctionnalité (lib/api/account.ts, features/community/api.ts).
 *
 * URL de l'API : variable d'env VITE_API_URL (ex. https://api.mon-domaine.com).
 */
export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  /** ERROR_CODE renvoyé par le backend (si présent), utile pour mapper côté front. */
  code?: string
  /** Secondes à attendre (header Retry-After des réponses 429). */
  retryAfter?: number
  constructor(
    status: number,
    message: string,
    code?: string,
    retryAfter?: number,
  ) {
    super(message)
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

/** Codes qui veulent dire « session terminée » : il faut se reconnecter. */
export const SESSION_ERROR_CODES = [
  'TOKEN_MISSING',
  'TOKEN_INVALID',
  'TOKEN_EXPIRED',
  'ACCOUNT_DISABLED',
]

type SessionErrorHandler = (error: ApiError) => void

let onSessionError: SessionErrorHandler | null = null

/**
 * Appelé quand une requête authentifiée échoue parce que la session n'est
 * plus valide (token expiré, compte désactivé…). App s'en sert pour
 * déconnecter et rouvrir la connexion.
 */
export function setSessionErrorHandler(handler: SessionErrorHandler | null) {
  onSessionError = handler
}

/** Extrait un texte lisible d'une valeur `detail` (string, liste, ou objet). */
function messageFrom(v: unknown): string | null {
  if (typeof v === 'string') return v
  if (Array.isArray(v)) {
    const msgs = v
      .map((d) => messageFrom(d))
      .filter((m): m is string => Boolean(m))
    return msgs.length ? msgs.join(' · ') : null
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    for (const k of ['message', 'msg', 'detail', 'error']) {
      const m = messageFrom(o[k])
      if (m) return m
    }
  }
  return null
}

/**
 * Gère les formats d'erreur FastAPI :
 *  - { detail: "texte" }
 *  - { detail: [{ msg }] }                     (validation Pydantic)
 *  - { detail: { error_code, message } }       (erreurs custom)
 *  - { error_code, detail } / { message }      (à plat)
 */
function extractError(data: unknown): {
  message: string | null
  code?: string
} {
  if (!data || typeof data !== 'object') return { message: null }
  const obj = data as Record<string, unknown>
  const detail = obj.detail
  const detailObj =
    detail && typeof detail === 'object' && !Array.isArray(detail)
      ? (detail as Record<string, unknown>)
      : null
  const rawCode = obj.error_code ?? detailObj?.error_code
  return {
    message: messageFrom(detail) ?? messageFrom(obj),
    code: typeof rawCode === 'string' ? rawCode : undefined,
  }
}

export type QueryValue = string | number | boolean | null | undefined

export type Query = Record<string, QueryValue | QueryValue[]>

export type RequestOptions = {
  method?: string
  token?: string | null
  json?: unknown
  form?: FormData
  /** Paramètres d'URL ; un tableau donne un paramètre répété (?tags=a&tags=b). */
  query?: Query
}

function withQuery(path: string, query?: Query): string {
  if (!query) return path
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      if (v !== undefined && v !== null && v !== '')
        params.append(key, String(v))
    }
  }
  const qs = params.toString()
  return qs ? `${path}?${qs}` : path
}

export async function request<T>(
  rawPath: string,
  { method = 'GET', token, json, form, query }: RequestOptions = {},
): Promise<T> {
  const path = withQuery(rawPath, query)
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`

  let body: BodyInit | undefined
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form // le navigateur ajoute le boundary multipart
  }

  let res: Response
  try {
    res = await fetch(API_URL + path, { method, headers, body })
  } catch {
    // Réseau coupé, API éteinte, ou blocage CORS : le détail est dans la console.
    console.error(
      `[api] ${method} ${API_URL}${path} a échoué (réseau / CORS ?)`,
    )
    throw new ApiError(
      0,
      `Cannot reach the server (${API_URL}). Check your connection or the API URL.`,
    )
  }

  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    /* réponse non JSON */
  }

  if (!res.ok) {
    const { message, code } = extractError(data)
    const retry = Number(res.headers.get('Retry-After'))
    const error = new ApiError(
      res.status,
      message ?? `Request failed (${res.status}).`,
      code,
      Number.isFinite(retry) && retry > 0 ? retry : undefined,
    )
    if (token && code && SESSION_ERROR_CODES.includes(code)) {
      onSessionError?.(error)
    }
    throw error
  }
  return data as T
}
