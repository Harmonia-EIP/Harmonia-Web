/** Utilitaires purs de la page compte (dates, stats, paramètres). */
import type { HistoryEntry } from '../../lib/api/account'

// ─── Dates ──────────────────────────────────────────────────

export const DAY = 86_400_000
export const dateFmt = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
export const shortFmt = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
})
export const relFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** Le serveur peut renvoyer des dates sans fuseau : on les considère en UTC. */
export function toDate(value: string): Date {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  const d = new Date(hasZone ? value : `${value}Z`)
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}

export function timeAgo(d: Date): string {
  const diff = d.getTime() - Date.now()
  const abs = Math.abs(diff)
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000_000],
    ['month', 2_592_000_000],
    ['week', 604_800_000],
    ['day', DAY],
    ['hour', 3_600_000],
    ['minute', 60_000],
  ]
  for (const [unit, ms] of units) {
    if (abs >= ms) return relFmt.format(Math.round(diff / ms), unit)
  }
  return 'just now'
}

// ─── Stats ──────────────────────────────────────────────────

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function computeStats(history: HistoryEntry[]) {
  const now = new Date()
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (13 - i),
    )
    return { date, key: dayKey(date), count: 0 }
  })
  const slots = new Map(days.map((d) => [d.key, d]))
  const types = new Map<string, number>()

  let week = 0
  let lastUsed: Date | null = null

  for (const h of history) {
    const created = toDate(h.created_at)
    const used = toDate(h.last_used_at ?? h.created_at)

    const slot = slots.get(dayKey(created))
    if (slot) slot.count += 1
    if (now.getTime() - created.getTime() < 7 * DAY) week += 1
    if (!lastUsed || used > lastUsed) lastUsed = used
    types.set(h.type, (types.get(h.type) ?? 0) + 1)
  }

  const top = [...types.entries()].sort((a, b) => b[1] - a[1])[0]
  return {
    total: history.length,
    week,
    lastUsed,
    top: top ? { type: top[0], count: top[1] } : null,
    days,
    types,
  }
}

// ─── Paramètres d'une génération ────────────────────────────

export function parseParams(raw: unknown): Record<string, unknown> {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return {}
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return {}
}

export function formatValue(v: unknown): string {
  if (typeof v === 'number')
    return Number.isInteger(v) ? String(v) : v.toFixed(2)
  if (typeof v === 'string' || typeof v === 'boolean') return String(v)
  if (v === null || v === undefined) return '—'
  return JSON.stringify(v)
}

export function prettyKey(key: string) {
  return key.replace(/[_-]+/g, ' ')
}

/** Nom du modèle IA à afficher (null si l'entrée n'en a pas gardé). */
export function modelLabel(h: HistoryEntry): string | null {
  const label = (h.model_name ?? h.model_id ?? '').toString().trim()
  return label || null
}
