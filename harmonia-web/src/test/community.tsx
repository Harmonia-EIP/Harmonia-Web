import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import type { Profile } from '../lib/api/account'
import type * as api from '../features/community/api'
import CommunityRoutes from '../features/community/CommunityRoutes'
import {
  CommunityContext,
  type CommunitySession,
} from '../features/community/session'

type Handler = (body: unknown, url: URL) => unknown

type Routes = Record<string, Handler | unknown>

export class HttpError {
  status: number
  body: unknown
  constructor(status: number, body: unknown) {
    this.status = status
    this.body = body
  }
}

/** `routes` : { 'GET /presets/1': réponse | (body, url) => réponse }. */
export function mockApi(routes: Routes) {
  const calls: { method: string; path: string; body: unknown; url: URL }[] = []
  const fetch = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input)
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(init.body as string) : undefined
    calls.push({ method, path: url.pathname, body, url })
    const key = `${method} ${url.pathname}`
    if (!(key in routes)) {
      return new Response(
        JSON.stringify({ error_code: 'NOT_FOUND', detail: key }),
        { status: 404 },
      )
    }
    const value = routes[key]
    try {
      const result =
        typeof value === 'function' ? (value as Handler)(body, url) : value
      if (result === null) return new Response(null, { status: 204 })
      return new Response(JSON.stringify(result), { status: 200 })
    } catch (e) {
      if (e instanceof HttpError)
        return new Response(JSON.stringify(e.body), { status: e.status })
      throw e
    }
  })
  vi.stubGlobal('fetch', fetch)
  return calls
}

export const me: Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'L',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}

export const bob = { id: 2, username: 'bob', avatar_url: null }

export function preset(over: Partial<api.PresetDetail> = {}): api.PresetDetail {
  return {
    id: 10,
    name: 'Warm pad',
    status: 'published',
    tags: ['pad'],
    author: bob,
    saves_count: 3,
    rating_avg: 4.5,
    rating_count: 2,
    is_remix: false,
    remix_of: null,
    created_at: '2026-11-01T10:00:00Z',
    published_at: '2026-11-02T10:00:00Z',
    description: 'Soft and wide',
    parameters: { cutoff: 0.4, reverb_mix: 0.6 },
    is_owner: false,
    in_library: false,
    my_rating: null,
    ...over,
  }
}

export function comment(over: Partial<api.Comment> = {}): api.Comment {
  return {
    id: 100,
    preset_id: 10,
    parent_id: null,
    author: bob,
    body: 'Nice sound',
    is_deleted: false,
    is_edited: false,
    created_at: '2026-11-03T10:00:00Z',
    edited_at: null,
    proposal: null,
    can_edit: false,
    can_delete: false,
    replies: [],
    ...over,
  }
}

export const page = <T,>(items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
})

export function renderAt(
  hash: string,
  session: Partial<CommunitySession> = {},
) {
  window.location.hash = hash
  const value: CommunitySession = {
    token: 'tok',
    me,
    isModerator: false,
    requestSignIn: vi.fn(),
    toast: vi.fn(),
    ...session,
  }
  const segments = hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .split('/')
    .filter(Boolean)
  render(
    <CommunityContext.Provider value={value}>
      <CommunityRoutes segments={segments} />
    </CommunityContext.Provider>,
  )
  return value
}

/** Une section de la page compte, seule, avec la session voulue. */
export function renderSection(node: ReactNode) {
  render(
    <CommunityContext.Provider
      value={{
        token: 'tok',
        me,
        isModerator: false,
        requestSignIn: vi.fn(),
        toast: vi.fn(),
      }}
    >
      {node}
    </CommunityContext.Provider>,
  )
}
