import { describe, expect, it, vi } from 'vitest'
import { ApiError, setSessionErrorHandler } from '../components/accountApi'
import { href, parseHash, routes } from '../router'
import * as api from './api'
import { errorMessage } from './errors'
import { notificationTarget, notificationText } from './format'

const notif = (over: Partial<api.Notification>): api.Notification => ({
  id: 1,
  type: 'comment',
  actor: { id: 2, username: 'bob', avatar_url: null },
  preset: { id: 7, name: 'Warm pad' },
  comment_id: 42,
  is_read: false,
  created_at: '2026-12-01T10:00:00Z',
  ...over,
})

describe('errorMessage (based on error_code, never on detail)', () => {
  it.each([
    ['PRESET_NOT_FOUND', 404, 'Preset not found or access denied.'],
    [
      'LIBRARY_FULL',
      409,
      'My presets is full (100, the plugin limit). Remove a preset first.',
    ],
    ['CANNOT_RATE_OWN', 403, "You can't rate your own preset."],
    ['USER_NOT_FOUND', 404, 'No user with this username.'],
    ['COMMENTS_DISABLED', 403, 'Comments are disabled on a private preset.'],
  ])('%s', (code, status, expected) => {
    expect(errorMessage(new ApiError(status, 'raw backend text', code))).toBe(
      expected,
    )
  })

  it('shows the detail for INVALID_COMMENT and VALIDATION_ERROR', () => {
    expect(
      errorMessage(
        new ApiError(
          400,
          'Cannot reply to a deleted comment',
          'INVALID_COMMENT',
        ),
      ),
    ).toBe('Cannot reply to a deleted comment')
    expect(
      errorMessage(
        new ApiError(422, "Invalid value for 'body'", 'VALIDATION_ERROR'),
      ),
    ).toBe("Invalid value for 'body'")
  })

  it('uses Retry-After for RATE_LIMITED', () => {
    expect(errorMessage(new ApiError(429, 'x', 'RATE_LIMITED', 12))).toBe(
      'Too many requests. Try again in 12 s.',
    )
  })

  it('hides unknown server errors', () => {
    expect(errorMessage(new ApiError(500, 'Traceback…'))).toBe(
      'Server error. Please try again later.',
    )
  })
})

describe('notifications', () => {
  it.each<[api.NotificationType, string]>([
    ['comment', 'bob commented on your preset Warm pad'],
    ['reply', 'bob replied to a comment on Warm pad'],
    ['proposal', 'bob proposed a version of Warm pad'],
    ['rating', 'bob rated your preset Warm pad'],
    ['share', 'bob shared Warm pad with you'],
    ['friend_request', 'bob wants to be your friend'],
    ['friend_accepted', 'bob accepted your friend request'],
  ])('%s label', (type, text) => {
    expect(notificationText(notif({ type }))).toBe(text)
  })

  it('says “Someone” when the actor account was deleted', () => {
    expect(notificationText(notif({ actor: null }))).toBe(
      'Someone commented on your preset Warm pad',
    )
  })

  it.each<[api.NotificationType, string]>([
    ['comment', '#/presets/7?tab=comments&comment=42'],
    ['reply', '#/presets/7?tab=comments&comment=42'],
    ['proposal', '#/presets/7?tab=versions'],
    ['rating', '#/presets/7'],
    ['share', '#/presets/7'],
    ['friend_request', '#/account?section=friends'],
    ['friend_accepted', '#/account?section=friends'],
  ])('%s opens %s', (type, target) => {
    expect(notificationTarget(notif({ type }))).toBe(target)
  })
})

describe('router', () => {
  it('parses segments and query', () => {
    const loc = parseHash('#/presets/12?tab=comments&comment=4')
    expect(loc.segments).toEqual(['presets', '12'])
    expect(loc.query.get('tab')).toBe('comments')
    expect(loc.query.get('comment')).toBe('4')
  })

  it('builds links without empty values', () => {
    expect(href('/gallery', { q: '', page: 2 })).toBe('#/gallery?page=2')
    expect(routes.preset(3, 'info')).toBe('#/presets/3')
  })
})

describe('community api client', () => {
  const ok = (body: unknown = {}, status = 200) =>
    vi.fn().mockImplementation(
      async () =>
        new Response(status === 204 ? null : JSON.stringify(body), {
          status,
        }),
    )

  it('repeats tags and badges in the gallery query', async () => {
    const fetch = ok({ items: [], total: 0, page: 1, page_size: 20 })
    vi.stubGlobal('fetch', fetch)
    await api.getGallery(null, {
      sort: 'rating',
      tags: ['bass', 'dark'],
      badges: ['ai_generated', 'manual'],
      q: 'warm',
      page: 2,
    })
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.pathname).toBe('/presets/gallery')
    expect(url.searchParams.getAll('tags')).toEqual(['bass', 'dark'])
    expect(url.searchParams.getAll('badges')).toEqual([
      'ai_generated',
      'manual',
    ])
    expect(url.searchParams.get('sort')).toBe('rating')
    expect(url.searchParams.get('q')).toBe('warm')
    expect(url.searchParams.get('page')).toBe('2')
    // Visiteur : pas de header Authorization
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })

  it('sends only the edited fields when updating a preset', async () => {
    const fetch = ok({})
    vi.stubGlobal('fetch', fetch)
    await api.updatePreset('tok', 5, { tags: ['pad'] })
    const [url, init] = fetch.mock.calls[0]
    expect(url).toMatch(/\/presets\/5$/)
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body)).toEqual({ tags: ['pad'] })
  })

  it('only sends parent_id for replies', async () => {
    const fetch = ok({})
    vi.stubGlobal('fetch', fetch)
    await api.postComment('tok', 5, 'Nice')
    await api.postComment('tok', 5, 'Agreed', 9)
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ body: 'Nice' })
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      body: 'Agreed',
      parent_id: 9,
    })
  })

  it('accepts empty 204 responses', async () => {
    vi.stubGlobal('fetch', ok(null, 204))
    await expect(api.deletePreset('tok', 5)).resolves.toBeNull()
  })

  it('reads Retry-After on 429', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error_code: 'RATE_LIMITED', detail: 'Slow down' }),
            { status: 429, headers: { 'Retry-After': '30' } },
          ),
        ),
    )
    const e = await api.getLibrary('tok').catch((err) => err)
    expect(e.code).toBe('RATE_LIMITED')
    expect(e.retryAfter).toBe(30)
  })

  it('reports an expired session only for authenticated calls', async () => {
    const handler = vi.fn()
    setSessionErrorHandler(handler)
    const expired = () =>
      new Response(
        JSON.stringify({ error_code: 'TOKEN_EXPIRED', detail: 'Expired' }),
        { status: 401 },
      )
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => expired()),
    )

    await api.getLibrary('tok').catch(() => {})
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0].code).toBe('TOKEN_EXPIRED')

    await api.getGallery(null, {}).catch(() => {})
    expect(handler).toHaveBeenCalledTimes(1)
    setSessionErrorHandler(null)
  })
})
