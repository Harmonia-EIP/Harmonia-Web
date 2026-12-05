import { useSyncExternalStore } from 'react'

/**
 * Petit routeur par hash : `#/presets/12?tab=comments&comment=4`
 * → { segments: ['presets', '12'], query: { tab: 'comments', comment: '4' } }.
 * Le hash marche sur un hébergement statique sans configuration serveur.
 */
export type Location = {
  segments: string[]
  query: URLSearchParams
}

function read(): string {
  return window.location.hash
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function parseHash(hash: string): Location {
  const raw = hash.replace(/^#\/?/, '')
  const [path, qs = ''] = raw.split('?')
  return {
    segments: path.split('/').filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(qs),
  }
}

export function useHashLocation(): Location {
  const hash = useSyncExternalStore(subscribe, read, () => '')
  return parseHash(hash)
}

/** Construit un lien `#/a/b?x=1` (les valeurs vides sont ignorées). */
export function href(
  path: string,
  query?: Record<string, string | number | null | undefined>,
): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== null && v !== undefined && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  return `#${path.startsWith('/') ? path : `/${path}`}${qs ? `?${qs}` : ''}`
}

export function navigate(to: string) {
  window.location.hash = to.startsWith('#') ? to.slice(1) : to
}

/* ─── Retour à la page précédente ──────────────────────────
   Chaque entrée d'historique du site reçoit sa position (`hmDepth`) dans
   history.state, et on garde le chemin (sans ?query) de chaque position.
   « Retour » remonte à la dernière page différente : les filtres, onglets et
   sections (?tab=, ?section=, ?q=) ne comptent pas comme des pages. */

const TRAIL_KEY = 'hm-trail'
let depth = 0
let trail: string[] = []
let replacing = false

const pathOf = (hash: string) => hash.replace(/^#\/?/, '').split('?')[0]

function readDepth(): number | null {
  const d = (window.history.state as { hmDepth?: unknown } | null)?.hmDepth
  return typeof d === 'number' ? d : null
}

function mark(d: number) {
  depth = d
  trail = trail.slice(0, d)
  trail[d] = pathOf(window.location.hash)
  window.history.replaceState(
    { ...(window.history.state as object | null), hmDepth: d },
    '',
  )
  try {
    sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail))
  } catch {
    /* stockage indisponible : le retour marche quand même dans l'onglet */
  }
}

function onHashChange() {
  const known = readDepth()
  if (replacing) {
    replacing = false
    mark(depth) // même position, autre adresse
  } else if (known === null) {
    mark(depth + 1) // nouvelle entrée
  } else {
    depth = known // retour / avance du navigateur
    trail[depth] = pathOf(window.location.hash)
  }
}

/** À appeler une fois au démarrage (main.tsx). Idempotent. */
let started = false
export function startHistory() {
  if (started) return
  started = true
  try {
    trail = JSON.parse(sessionStorage.getItem(TRAIL_KEY) ?? '[]') as string[]
  } catch {
    trail = []
  }
  const known = readDepth()
  if (known === null) mark(0)
  else {
    depth = known
    trail[depth] = pathOf(window.location.hash)
  }
  window.addEventListener('hashchange', onHashChange)
}

/** Remplace l'adresse sans créer d'entrée (redirections). */
export function replaceHash(to: string) {
  replacing = true
  window.location.replace(to.startsWith('#') ? to : `#${to}`)
}

/** Page précédente du site (autre chemin), sinon `fallback` (adresse ou action). */
export function goBack(fallback: string | (() => void)) {
  const here = pathOf(window.location.hash)
  for (let i = depth - 1; i >= 0; i--) {
    if (trail[i] !== undefined && trail[i] !== here) {
      window.history.go(i - depth)
      return
    }
  }
  if (typeof fallback === 'string') navigate(fallback)
  else fallback()
}

export const routes = {
  home: '#/',
  project: '#/project',
  account: '#/account',
  settings: '#/settings',
  // Sections de la page compte (« My presets », « History »…)
  myPresets: '#/account?section=presets',
  history: '#/account?section=history',
  shared: '#/account?section=shared',
  friends: '#/account?section=friends',
  gallery: '#/gallery',
  notificationSettings: '#/notifications/settings',
  preset: (
    id: number,
    tab?: 'info' | 'comments' | 'versions',
    comment?: number | null,
  ) =>
    href(`/presets/${id}`, { tab: tab === 'info' ? undefined : tab, comment }),
}
