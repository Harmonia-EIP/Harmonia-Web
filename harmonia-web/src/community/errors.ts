import { ApiError } from '../components/accountApi'

/**
 * Message affiché pour chaque error_code du backend. L'interface se base
 * toujours sur le code, jamais sur le texte de `detail` (sauf quand la spec
 * demande d'afficher le detail : INVALID_COMMENT, VALIDATION_ERROR).
 */
const MESSAGES: Record<string, string> = {
  TOKEN_MISSING: 'Please sign in to continue.',
  TOKEN_INVALID: 'Your session has ended. Please sign in again.',
  TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  ACCOUNT_DISABLED: 'Your account has been disabled.',
  NO_PERMISSION: "You don't have permission to do this.",
  PRESET_NOT_FOUND: 'Preset not found or access denied.',
  INVALID_TAG: 'Unknown tag.',
  LIBRARY_FULL:
    'My presets is full (100, the plugin limit). Remove a preset first.',
  ALREADY_IN_LIBRARY: 'Already in your presets.',
  NOT_IN_LIBRARY: 'This preset is not in your presets.',
  USER_NOT_FOUND: 'No user with this username.',
  CANNOT_FRIEND_SELF: "You can't add yourself.",
  FRIEND_REQUEST_EXISTS: 'Request already sent.',
  ALREADY_FRIENDS: 'You are already friends.',
  FRIEND_REQUEST_NOT_FOUND: 'Request not found.',
  NOT_FRIENDS: 'You can only do this with your friends.',
  SHARE_NOT_FOUND: 'This preset is not shared with this user.',
  CANNOT_RATE_OWN: "You can't rate your own preset.",
  PRESET_NOT_PUBLISHED: 'Only published presets can be rated.',
  COMMENTS_DISABLED: 'Comments are disabled on a private preset.',
  COMMENT_NOT_FOUND: 'Comment not found.',
  NOT_FOUND: 'Page or resource not found.',
  METHOD_NOT_ALLOWED:
    'Unexpected error (method not allowed). Please report it.',
  CONFLICT: 'Action already done. Reload the page.',
  INTERNAL_ERROR: 'Server error. Please try again later.',
}

/** Codes dont on affiche le `detail` renvoyé par le backend. */
const SHOW_DETAIL = new Set(['INVALID_COMMENT', 'VALIDATION_ERROR'])

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const code = error.code
    if (code === 'METHOD_NOT_ALLOWED') {
      console.error('[api] METHOD_NOT_ALLOWED (bug front)', error)
    }
    if (code === 'RATE_LIMITED') {
      return error.retryAfter
        ? `Too many requests. Try again in ${error.retryAfter} s.`
        : 'Too many requests. Try again in a moment.'
    }
    if (code && SHOW_DETAIL.has(code)) return error.message
    if (code && MESSAGES[code]) return MESSAGES[code]
    if (error.status === 0) return error.message
    if (error.status >= 500) return MESSAGES.INTERNAL_ERROR
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof ApiError ? error.code : undefined
}
