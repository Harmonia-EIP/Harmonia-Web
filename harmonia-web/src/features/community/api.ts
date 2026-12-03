/**
 * Client de la partie communautaire (F21–F34) : presets, partage, liste,
 * notes, commentaires, versions, amis, notifications.
 *
 * Toutes les routes sont décrites dans le Swagger du backend (/docs).
 * `token` vaut null pour un visiteur : seules les routes publiques
 * (galerie, preset publié, commentaires, versions, tags) répondent alors.
 */
import { request } from '../../lib/api/client'

type Token = string | null

// ─── Types ───────────────────────────────────────────────────

export type PresetStatus = 'private' | 'shared' | 'published'
export type GallerySort = 'recent' | 'rating' | 'popular'

export type Author = {
  id: number
  username: string | null
  avatar_url: string | null
}

export type RemixRef = { id: number; name: string; author: Author }

export type PresetSummary = {
  id: number
  name: string
  status: PresetStatus
  tags: string[]
  author: Author
  saves_count: number
  rating_avg: number | null
  rating_count: number
  is_remix: boolean
  remix_of: RemixRef | null
  /** Modèle IA qui a généré le son, comme l'historique (absent / null : inconnu) */
  model_id?: string | null
  model_name?: string | null
  created_at: string
  published_at: string | null
}

export type PresetDetail = PresetSummary & {
  description: string | null
  parameters: Record<string, number>
  is_owner: boolean
  in_library: boolean
  my_rating: number | null
}

export type Page<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
}

export type Tag = { slug: string; label: string }

export type LibraryItem = { added_at: string; preset: PresetDetail }
export type Library = { count: number; limit: number; items: LibraryItem[] }

export type Share = Author & { shared_at: string }

export type RatingResult = {
  my_rating: number | null
  rating_avg: number | null
  rating_count: number
}

export type ParameterChange = {
  name: string
  old: number | null
  new: number | null
}

export type Proposal = {
  parameters: Record<string, number>
  changes: ParameterChange[]
}

export type Comment = {
  id: number
  preset_id: number
  parent_id: number | null
  author: Author | null
  body: string | null
  is_deleted: boolean
  is_edited: boolean
  created_at: string
  edited_at: string | null
  proposal: Proposal | null
  can_edit: boolean
  can_delete: boolean
  replies: Comment[]
}

export type Friend = Author & { since: string }
export type FriendRequest = { id: number; user: Author; created_at: string }
export type FriendRequests = {
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
}
export type FriendRequestResult =
  | { status: 'pending'; request: FriendRequest | null; friend?: null }
  | { status: 'accepted'; friend: Friend | null; request?: null }

export type NotificationType =
  | 'comment'
  | 'reply'
  | 'proposal'
  | 'rating'
  | 'share'
  | 'friend_request'
  | 'friend_accepted'

export type Notification = {
  id: number
  type: NotificationType
  actor: Author | null
  preset: { id: number; name: string } | null
  comment_id: number | null
  is_read: boolean
  created_at: string
}

export type NotificationPage = Page<Notification> & { unread_count: number }

export type NotificationPreferences = Record<NotificationType, boolean>

export type PresetChanges = {
  name?: string
  description?: string
  tags?: string[]
}

/** POST /presets : nouveau preset (Private, ajouté à « My presets »). */
export type PresetCreate = {
  name: string
  parameters: Record<string, number>
  description?: string
  tags?: string[]
  /** Modèle IA de la génération (sauvegarde depuis l'historique) */
  model_id?: string | null
  model_name?: string | null
}

export type GalleryQuery = {
  sort?: GallerySort
  tags?: string[]
  q?: string
  page?: number
  page_size?: number
}

/** Limites imposées par le backend (affichées dans les formulaires). */
export const LIMITS = {
  name: 100,
  description: 500,
  tags: 5,
  comment: 2000,
  library: 100,
  pageSize: 20,
} as const

// ─── Presets ─────────────────────────────────────────────────

export const getTags = () => request<Tag[]>('/presets/tags')

export const getMyPresets = (token: Token, page = 1) =>
  request<Page<PresetSummary>>('/presets/mine', {
    token,
    query: { page, page_size: LIMITS.pageSize },
  })

export const getGallery = (token: Token, q: GalleryQuery) =>
  request<Page<PresetSummary>>('/presets/gallery', {
    token,
    query: { page_size: LIMITS.pageSize, ...q },
  })

export const getSharedWithMe = (token: Token, page = 1) =>
  request<Page<PresetSummary>>('/presets/shared-with-me', {
    token,
    query: { page, page_size: LIMITS.pageSize },
  })

export const getPreset = (token: Token, id: number) =>
  request<PresetDetail>(`/presets/${id}`, { token })

export const createPreset = (token: Token, preset: PresetCreate) =>
  request<PresetDetail>('/presets', { method: 'POST', token, json: preset })

export const updatePreset = (
  token: Token,
  id: number,
  changes: PresetChanges,
) =>
  request<PresetDetail>(`/presets/${id}`, {
    method: 'PATCH',
    token,
    json: changes,
  })

export const setPresetStatus = (
  token: Token,
  id: number,
  status: PresetStatus,
) =>
  request<PresetDetail>(`/presets/${id}/status`, {
    method: 'PUT',
    token,
    json: { status },
  })

export const unpublishPreset = (token: Token, id: number) =>
  request<PresetDetail>(`/presets/${id}/unpublish`, { method: 'POST', token })

export const deletePreset = (token: Token, id: number) =>
  request<null>(`/presets/${id}`, { method: 'DELETE', token })

// ─── Partage (F26) ───────────────────────────────────────────

export const getShares = (token: Token, id: number) =>
  request<Share[]>(`/presets/${id}/shares`, { token })

export const sharePreset = (token: Token, id: number, userIds: number[]) =>
  request<PresetDetail>(`/presets/${id}/shares`, {
    method: 'POST',
    token,
    json: { user_ids: userIds },
  })

export const unsharePreset = (token: Token, id: number, userId: number) =>
  request<PresetDetail>(`/presets/${id}/shares/${userId}`, {
    method: 'DELETE',
    token,
  })

// ─── Notes (F29) ─────────────────────────────────────────────

export const ratePreset = (token: Token, id: number, stars: number) =>
  request<RatingResult>(`/presets/${id}/rating`, {
    method: 'PUT',
    token,
    json: { stars },
  })

export const unratePreset = (token: Token, id: number) =>
  request<RatingResult>(`/presets/${id}/rating`, { method: 'DELETE', token })

// ─── Commentaires, versions (F30–F33) ────────────────────────

export const getComments = (token: Token, presetId: number, page = 1) =>
  request<Page<Comment>>(`/presets/${presetId}/comments`, {
    token,
    query: { page },
  })

/** `proposal` : version proposée (commentaire racine seulement). */
export const postComment = (
  token: Token,
  presetId: number,
  body: string,
  parentId?: number | null,
  proposal?: Record<string, number> | null,
) =>
  request<Comment>(`/presets/${presetId}/comments`, {
    method: 'POST',
    token,
    json: {
      body,
      ...(parentId ? { parent_id: parentId } : {}),
      ...(proposal ? { proposal: { parameters: proposal } } : {}),
    },
  })

export const editComment = (token: Token, id: number, body: string) =>
  request<Comment>(`/comments/${id}`, {
    method: 'PATCH',
    token,
    json: { body },
  })

export const deleteComment = (token: Token, id: number) =>
  request<null>(`/comments/${id}`, { method: 'DELETE', token })

export const getVersions = (token: Token, presetId: number) =>
  request<Comment[]>(`/presets/${presetId}/versions`, { token })

/** Ajoute une version à ma liste : crée une copie privée (remix). */
export const saveVersion = (token: Token, commentId: number) =>
  request<PresetDetail>(`/comments/${commentId}/save-version`, {
    method: 'POST',
    token,
  })

// ─── Ma liste (F28) ──────────────────────────────────────────

export const getLibrary = (token: Token) =>
  request<Library>('/library', { token })

export const addToLibrary = (token: Token, presetId: number) =>
  request<LibraryItem>('/library', {
    method: 'POST',
    token,
    json: { preset_id: presetId },
  })

export const removeFromLibrary = (token: Token, presetId: number) =>
  request<null>(`/library/${presetId}`, { method: 'DELETE', token })

// ─── Amis (F25) ──────────────────────────────────────────────

export const getFriends = (token: Token) =>
  request<Friend[]>('/friends', { token })

export const getFriendRequests = (token: Token) =>
  request<FriendRequests>('/friends/requests', { token })

export const sendFriendRequest = (token: Token, username: string) =>
  request<FriendRequestResult>('/friends/requests', {
    method: 'POST',
    token,
    json: { username },
  })

export const acceptFriendRequest = (token: Token, id: number) =>
  request<Friend>(`/friends/requests/${id}/accept`, { method: 'POST', token })

export const declineFriendRequest = (token: Token, id: number) =>
  request<null>(`/friends/requests/${id}/decline`, { method: 'POST', token })

export const cancelFriendRequest = (token: Token, id: number) =>
  request<null>(`/friends/requests/${id}`, { method: 'DELETE', token })

export const removeFriend = (token: Token, userId: number) =>
  request<null>(`/friends/${userId}`, { method: 'DELETE', token })

// ─── Notifications (F34) ─────────────────────────────────────

export const getNotifications = (
  token: Token,
  {
    page = 1,
    unreadOnly = false,
  }: { page?: number; unreadOnly?: boolean } = {},
) =>
  request<NotificationPage>('/notifications', {
    token,
    query: { page, unread_only: unreadOnly || undefined },
  })

export const getUnreadCount = (token: Token) =>
  request<{ unread_count: number }>('/notifications/unread-count', { token })

export const markNotificationRead = (token: Token, id: number) =>
  request<Notification>(`/notifications/${id}/read`, { method: 'POST', token })

export const markAllNotificationsRead = (token: Token) =>
  request<null>('/notifications/read-all', { method: 'POST', token })

export const getNotificationPreferences = (token: Token) =>
  request<NotificationPreferences>('/notifications/preferences', { token })

export const updateNotificationPreferences = (
  token: Token,
  changes: Partial<NotificationPreferences>,
) =>
  request<NotificationPreferences>('/notifications/preferences', {
    method: 'PUT',
    token,
    json: changes,
  })
