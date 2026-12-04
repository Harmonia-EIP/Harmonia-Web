import { useSyncExternalStore } from 'react'
import type { PaletteColor } from './api/account'

/**
 * Préférences d'interface, gardées dans le navigateur (localStorage) :
 *
 * - couleurs : la palette du plugin (3 couleurs + celle sélectionnée), liée au
 *   compte. Elle vient de GET /profile/me et se modifie par
 *   PUT /profile/{id}/palette ; on en garde une copie pour l'appliquer dès le
 *   chargement. Connecté, le site prend la couleur sélectionnée.
 * - info-bulles : mêmes niveaux que le plugin (tout, paramètres audio seuls,
 *   header / interface seuls, aucune). Liées au compte comme la palette
 *   (champ tooltip_mode), elles s'appliquent aussi dans le plugin.
 */

/**
 * Info-bulles affichées : toutes, paramètres audio seuls, header / interface
 * seuls, aucune. Mêmes valeurs que le backend (tooltip_mode) et le plugin.
 */
export type TooltipLevel = 'all' | 'audio' | 'header' | 'none'
export const TOOLTIP_LEVELS: TooltipLevel[] = ['all', 'audio', 'header', 'none']
export type TipKind = 'audio' | 'interface'

export type Prefs = {
  tooltips: TooltipLevel
  /** Les 3 couleurs du plugin (#RRGGBB), dans l'ordre des ids 1, 2, 3 */
  palette: string[] | null
  /** Couleur sélectionnée (last_color_id : 1, 2 ou 3) */
  active: number
}

const STORAGE_KEY = 'harmonia.prefs'
/** Palette d'un compte qui ne l'a jamais modifiée (identique au backend) */
export const DEFAULT_PALETTE = ['#00D4FF', '#7B8CFF', '#9AA5B8']

const DEFAULTS: Prefs = { tooltips: 'all', palette: null, active: 1 }
const HEX = /^#[0-9a-f]{6}$/i

export function isTooltipLevel(value: unknown): value is TooltipLevel {
  return TOOLTIP_LEVELS.includes(value as TooltipLevel)
}

function sanitize(value: unknown): Prefs {
  const v = (value ?? {}) as Partial<Prefs>
  const palette =
    Array.isArray(v.palette) &&
    v.palette.length === 3 &&
    v.palette.every((c) => typeof c === 'string' && HEX.test(c))
      ? v.palette
      : null
  return {
    tooltips: isTooltipLevel(v.tooltips) ? v.tooltips : 'all',
    palette,
    active:
      Number.isInteger(v.active) && v.active! >= 1 && v.active! <= 3
        ? v.active!
        : 1,
  }
}

function load(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? sanitize(JSON.parse(raw)) : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

let state = load()
const listeners = new Set<() => void>()

export function getPrefs(): Prefs {
  return state
}

export function setPrefs(patch: Partial<Prefs>) {
  state = sanitize({ ...state, ...patch })
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* stockage indisponible : réglage valable jusqu'au rechargement */
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Réglage changé dans un autre onglet
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    state = load()
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, getPrefs)
}

/**
 * Recopie les réglages du compte renvoyés par l'API (profil ou PUT palette) :
 * palette du plugin, couleur sélectionnée et mode d'info-bulles.
 */
export function syncServerPrefs(server: {
  palette: PaletteColor[]
  last_color_id: number | null
  tooltip_mode?: string | null
}) {
  const colours = [1, 2, 3].map(
    (id) =>
      server.palette.find((p) => p.id === id)?.color ?? DEFAULT_PALETTE[id - 1],
  )
  setPrefs({
    palette: colours,
    active: server.last_color_id ?? 1,
    // Ancien backend sans le champ : on garde le choix local
    ...(isTooltipLevel(server.tooltip_mode)
      ? { tooltips: server.tooltip_mode }
      : {}),
  })
}

// ─── Info-bulles ─────────────────────────────────────────────

/** `header` montre les info-bulles d'interface (header, boutons, statuts…). */
export function showsTip(level: TooltipLevel, kind: TipKind) {
  if (level === 'all') return true
  return level === (kind === 'audio' ? 'audio' : 'header')
}

// ─── Couleur ─────────────────────────────────────────────────

type Rgb = [number, number, number]

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Luminance relative WCAG (0 = noir, 1 = blanc). */
function luminance([r, g, b]: Rgb) {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  a.map((c, i) => Math.round(c + (b[i] - c) * t)) as Rgb

/** Fond le plus sombre du site (#05060a) */
const BG_LUMINANCE = luminance([5, 6, 10])

/**
 * Éclaircit une couleur trop sombre pour qu'un texte de cette couleur reste
 * lisible sur le fond du site (contraste WCAG >= 4.5:1, comme dans le plugin).
 */
export function readableAccent(hex: string): Rgb {
  const rgb = hexToRgb(hex)
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(rgb, [255, 255, 255], t)
    if ((luminance(c) + 0.05) / (BG_LUMINANCE + 0.05) >= 4.5) return c
  }
  return [255, 255, 255]
}

/** Couleur sélectionnée du plugin, ou null (déconnecté : bleu du site). */
export function activeAccent(prefs: Prefs, signedIn: boolean): string | null {
  if (!signedIn || !prefs.palette) return null
  return prefs.palette[prefs.active - 1] ?? null
}

/**
 * Applique les préférences à la page : variables CSS de la couleur d'accent
 * (index.css) et niveau d'info-bulles.
 */
export function applyInterface(prefs: Prefs, signedIn: boolean) {
  const root = document.documentElement
  const accent = activeAccent(prefs, signedIn)
  if (accent) {
    const main = readableAccent(accent)
    const glow = main.map((c) => Math.round(c * 0.8))
    root.style.setProperty('--hm-accent-rgb', main.join(' '))
    root.style.setProperty('--hm-accent-2-rgb', glow.join(' '))
  } else {
    root.style.removeProperty('--hm-accent-rgb')
    root.style.removeProperty('--hm-accent-2-rgb')
  }
  root.dataset.tooltips = prefs.tooltips
}
