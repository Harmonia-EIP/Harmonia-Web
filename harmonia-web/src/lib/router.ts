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
