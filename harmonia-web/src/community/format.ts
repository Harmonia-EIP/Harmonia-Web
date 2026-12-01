/** Libellés et formatage de la partie communautaire. */
import { routes } from '../router'
import type { Author, Notification, Origin, PresetStatus } from './api'

// ─── Libellés ────────────────────────────────────────────────

export const ORIGIN_LABELS: Record<Origin, string> = {
  ai_raw: 'AI raw',
  ai_edited: 'AI + edited',
  manual: 'Manual',
}

export const STATUS_LABELS: Record<PresetStatus, string> = {
  private: 'Private',
  shared: 'Shared',
  published: 'Published',
}

export const STATUS_HINTS: Record<PresetStatus, string> = {
  private: 'Only you',
  shared: 'You and the friends you choose',
  published: 'Everyone, listed in the gallery',
}

const dateFmt = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Le backend peut renvoyer des dates sans fuseau : on les lit en UTC. */
export function formatDate(value: string): string {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  const d = new Date(hasZone ? value : `${value}Z`)
  return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d)
}

const dateTimeFmt = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(value: string): string {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  const d = new Date(hasZone ? value : `${value}Z`)
  return Number.isNaN(d.getTime()) ? '' : dateTimeFmt.format(d)
}

export function displayName(author: Author | null | undefined): string {
  return author?.username || 'Someone'
}

export function formatParam(value: number | null): string {
  if (value === null) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(3)
}

// ─── Notifications (F34) ─────────────────────────────────────

/** Texte d'une notification. `actor` null = compte supprimé → « Someone ». */
export function notificationText(n: Notification): string {
  const who = displayName(n.actor)
  const preset = n.preset?.name ?? 'a preset'
  switch (n.type) {
    case 'comment':
      return `${who} commented on your preset ${preset}`
    case 'reply':
      return `${who} replied to a comment on ${preset}`
    case 'proposal':
      return `${who} proposed a version of ${preset}`
    case 'rating':
      return `${who} rated your preset ${preset}`
    case 'share':
      return `${who} shared ${preset} with you`
    case 'friend_request':
      return `${who} wants to be your friend`
    case 'friend_accepted':
      return `${who} accepted your friend request`
    default:
      return `${who} did something`
  }
}

/** Où mène le clic sur une notification. */
export function notificationTarget(n: Notification): string {
  const presetId = n.preset?.id
  switch (n.type) {
    case 'comment':
    case 'reply':
      return presetId
        ? routes.preset(presetId, 'comments', n.comment_id)
        : routes.myPresets
    case 'proposal':
      return presetId ? routes.preset(presetId, 'versions') : routes.myPresets
    case 'rating':
    case 'share':
      return presetId ? routes.preset(presetId) : routes.myPresets
    case 'friend_request':
      return `${routes.friends}?tab=incoming`
    case 'friend_accepted':
      return routes.friends
    default:
      return routes.myPresets
  }
}

export const NOTIFICATION_TYPE_LABELS: Record<Notification['type'], string> = {
  comment: 'Comments on my presets',
  reply: 'Replies to my comments',
  proposal: 'Version proposals',
  rating: 'Ratings on my presets',
  share: 'Presets shared with me',
  friend_request: 'Friend requests',
  friend_accepted: 'Accepted friend requests',
}
