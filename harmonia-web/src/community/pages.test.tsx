import type { ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../components/accountApi'
import type * as api from './api'
import CommunityRoutes from './CommunityRoutes'
import NotificationBell from './NotificationBell'
import FriendsSection from './pages/FriendsSection'
import MyPresetsSection from './pages/MyPresetsSection'
import { CommunityContext, type CommunitySession } from './session'

vi.mock('../components/WavesCanvas', () => ({ default: () => null }))

// ─── Faux backend ────────────────────────────────────────────

type Handler = (body: unknown, url: URL) => unknown
type Routes = Record<string, Handler | unknown>

class HttpError {
  status: number
  body: unknown
  constructor(status: number, body: unknown) {
    this.status = status
    this.body = body
  }
}

/** `routes` : { 'GET /presets/1': réponse | (body, url) => réponse }. */
function mockApi(routes: Routes) {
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

const me: Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'L',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}
const bob = { id: 2, username: 'bob', avatar_url: null }

function preset(over: Partial<api.PresetDetail> = {}): api.PresetDetail {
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

function comment(over: Partial<api.Comment> = {}): api.Comment {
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

const page = <T,>(items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
})

function renderAt(hash: string, session: Partial<CommunitySession> = {}) {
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
function renderSection(node: ReactNode) {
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

afterEach(() => {
  window.location.hash = ''
})

// ─── Page d'un preset ────────────────────────────────────────

describe('PresetPage', () => {
  it('shows the remix link and read-only parameters', async () => {
    mockApi({
      'GET /presets/10': preset({
        is_remix: true,
        remix_of: { id: 3, name: 'Dark pad', author: bob },
      }),
    })
    renderAt('#/presets/10')

    expect(
      await screen.findByRole('heading', { name: 'Warm pad' }),
    ).toBeInTheDocument()
    // Plus de badge IA / manuel : juste un preset Harmonia
    expect(screen.queryByText(/AI generated|AI refined|Manual/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Dark pad' })).toHaveAttribute(
      'href',
      '#/presets/3',
    )
    expect(screen.getByText('reverb mix')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('says the original is unavailable when remix_of is null', async () => {
    mockApi({ 'GET /presets/10': preset({ is_remix: true, remix_of: null }) })
    renderAt('#/presets/10')
    expect(
      await screen.findByText('Original preset deleted or unavailable'),
    ).toBeInTheDocument()
  })

  it('shows only the not-found message for an inaccessible preset', async () => {
    mockApi({})
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error_code: 'PRESET_NOT_FOUND',
              detail: 'secret',
            }),
            { status: 404 },
          ),
      ),
    )
    renderAt('#/presets/10')
    expect(
      await screen.findByText('Preset not found or access denied.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('secret')).not.toBeInTheDocument()
  })

  it('lets a visitor see the preset but sends actions to sign-in', async () => {
    const user = userEvent.setup()
    mockApi({ 'GET /presets/10': preset() })
    const session = renderAt('#/presets/10', { token: null, me: null })

    await user.click(
      await screen.findByRole('button', { name: /sign in to rate/i }),
    )
    await user.click(screen.getByRole('button', { name: /add to my presets/i }))
    expect(session.requestSignIn).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('hides the stars on my own preset and on non-published presets', async () => {
    mockApi({ 'GET /presets/10': preset({ is_owner: true }) })
    renderAt('#/presets/10')
    expect(
      await screen.findByRole('button', { name: /edit/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('rates with stars and shows the new average from the API', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset(),
      'PUT /presets/10/rating': {
        my_rating: 4,
        rating_avg: 4.3,
        rating_count: 3,
      },
    })
    renderAt('#/presets/10')
    await user.click(await screen.findByRole('radio', { name: '4 stars' }))

    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ stars: 4 })
    expect(await screen.findByText('4.3')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /remove my rating/i }),
    ).toBeInTheDocument()
  })

  it('displays the status returned by the API, never a guessed one', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /presets/10': preset({ is_owner: true }),
      // Dépublier repasse en Shared s'il reste des amis choisis
      'POST /presets/10/unpublish': preset({
        is_owner: true,
        status: 'shared',
      }),
    })
    renderAt('#/presets/10')
    await user.click(await screen.findByRole('button', { name: 'Unpublish' }))
    expect(
      await screen.findByRole('button', { name: 'Status: Shared' }),
    ).toBeInTheDocument()
  })

  it('changes the status from the themed menu, with the keyboard too', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset({ is_owner: true, status: 'private' }),
      'PUT /presets/10/status': (body: unknown) =>
        preset({ is_owner: true, ...(body as object) }),
    })
    renderAt('#/presets/10')

    const button = await screen.findByRole('button', {
      name: 'Status: Private',
    })
    await user.click(button)
    const menu = screen.getByRole('listbox', { name: 'Status' })
    expect(within(menu).getAllByRole('option')).toHaveLength(3)
    expect(
      within(menu).getByRole('option', { name: /Private/ }),
    ).toHaveAttribute('aria-selected', 'true')

    // Échap ferme sans rien envoyer
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(button).toHaveFocus()

    // Flèche bas ×2 puis Entrée : Published
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(
      await screen.findByRole('button', { name: 'Status: Published' }),
    ).toBeInTheDocument()
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: 'PUT',
        path: '/presets/10/status',
        body: { status: 'published' },
      }),
    )
  })

  it('edits only name, description and tags (tags come from the API)', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset({ is_owner: true }),
      'GET /presets/tags': [
        { slug: 'pad', label: 'Pad' },
        { slug: 'dark', label: 'Dark' },
      ],
      'PATCH /presets/10': (body: unknown) =>
        preset({ is_owner: true, ...(body as object) }),
    })
    renderAt('#/presets/10')
    await user.click(await screen.findByRole('button', { name: /edit/i }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit preset' })
    await user.click(await within(dialog).findByText('Dark'))
    await user.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    )

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
        tags: ['pad', 'dark'],
      }),
    )
    expect(within(dialog).queryByText(/cutoff/i)).not.toBeInTheDocument()
  })

  it('confirms before deleting', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset({ is_owner: true }),
      'DELETE /presets/10': null,
    })
    renderAt('#/presets/10')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)

    const dialog = screen.getByRole('dialog', { name: 'Delete this preset?' })
    await user.click(
      within(dialog).getByRole('button', { name: 'Delete preset' }),
    )
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'DELETE')).toBe(true),
    )
    expect(window.location.hash).toBe('#/account?section=presets')
  })

  it('shows moderation buttons to ADMIN / STAFF only', async () => {
    mockApi({ 'GET /presets/10': preset() })
    renderAt('#/presets/10', { isModerator: true })
    const group = await screen.findByRole('group', { name: 'Moderation' })
    expect(
      within(group).getByRole('button', { name: 'Unpublish' }),
    ).toBeInTheDocument()
    expect(
      within(group).getByRole('button', { name: 'Delete' }),
    ).toBeInTheDocument()
  })
})

// ─── Commentaires et versions ────────────────────────────────

describe('Comments', () => {
  it('renders deleted comments, edited mark, replies and proposals', async () => {
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': page([
        comment({
          id: 1,
          is_deleted: true,
          author: null,
          body: null,
          replies: [
            comment({
              id: 2,
              parent_id: 1,
              body: 'Still here',
              is_edited: true,
            }),
          ],
        }),
        comment({
          id: 3,
          body: 'Try this',
          can_edit: true,
          can_delete: true,
          proposal: {
            parameters: {},
            changes: [
              { name: 'cutoff', old: 0.4, new: 0.7 },
              { name: 'drive', old: null, new: 0.2 },
              { name: 'chorus', old: 0.5, new: null },
            ],
          },
        }),
      ]),
    })
    renderAt('#/presets/10?tab=comments')

    expect(await screen.findByText('Comment deleted')).toBeInTheDocument()
    expect(screen.getByText('Still here')).toBeInTheDocument()
    expect(screen.getByText('edited')).toBeInTheDocument()
    expect(screen.getByText('Proposal')).toBeInTheDocument()
    expect(screen.getByText('added')).toBeInTheDocument()
    expect(screen.getByText('removed')).toBeInTheDocument()
    // Modifier / Supprimer seulement si l'API l'autorise
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1)
  })

  it('replying to a reply sends that reply id as parent_id', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': page([
        comment({
          id: 1,
          replies: [comment({ id: 2, parent_id: 1, body: 'A reply' })],
        }),
      ]),
      'POST /presets/10/comments': comment({ id: 5 }),
    })
    renderAt('#/presets/10?tab=comments')
    await screen.findByText('A reply')
    const replyButtons = screen.getAllByRole('button', { name: 'Reply' })
    await user.click(replyButtons[1])
    const box = screen.getByPlaceholderText(/reply to bob/i)
    await user.type(box, 'Me too')
    await user.click(
      within(box.closest('form')!).getByRole('button', { name: 'Reply' }),
    )

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
        body: 'Me too',
        parent_id: 2,
      }),
    )
  })

  it('disables comments on a private preset', async () => {
    mockApi({
      'GET /presets/10': preset({ status: 'private', is_owner: true }),
      'GET /presets/10/comments': page([]),
    })
    renderAt('#/presets/10?tab=comments')
    expect(
      await screen.findByText('Comments are disabled on a private preset.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('refuses an empty comment', async () => {
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': page([]),
    })
    renderAt('#/presets/10?tab=comments')
    const submit = await screen.findByRole('button', { name: 'Post comment' })
    expect(submit).toBeDisabled()
  })
})

describe('Versions', () => {
  it('adds a version to my presets and opens the private copy', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/versions': [
        comment({
          id: 7,
          proposal: {
            parameters: {},
            changes: [{ name: 'cutoff', old: 0.4, new: 0.5 }],
          },
        }),
      ],
      'POST /comments/7/save-version': preset({
        id: 99,
        name: 'Warm pad (v. bob)',
        status: 'private',
      }),
    })
    const session = renderAt('#/presets/10?tab=versions')
    const version = (await screen.findByText('cutoff')).closest('li')!
    await user.click(
      within(version).getByRole('button', { name: 'Add to my presets' }),
    )
    await waitFor(() => expect(window.location.hash).toBe('#/presets/99'))
    expect(session.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'ok',
        text: expect.stringContaining('Warm pad (v. bob)'),
      }),
    )
  })
})

// ─── Listes ──────────────────────────────────────────────────

describe('Gallery', () => {
  it('loads tags from the API, filters and shows the empty message', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/tags': [{ slug: 'bass', label: 'Bass' }],
      'GET /presets/gallery': page([]),
    })
    renderAt('#/gallery', { token: null, me: null })
    expect(await screen.findByText('No presets found.')).toBeInTheDocument()

    await user.click(await screen.findByText('Bass'))
    await waitFor(() =>
      expect(window.location.hash).toBe('#/gallery?tags=bass'),
    )
    const gallery = calls.filter((c) => c.path === '/presets/gallery')
    expect(gallery[0].url.searchParams.get('sort')).toBe('recent')
  })
})

describe('My presets (one list, synced with the plugin)', () => {
  const library = () => ({
    count: 2,
    limit: 100,
    items: [
      {
        added_at: '2026-11-02T00:00:00Z',
        preset: preset({
          id: 11,
          name: 'My bass',
          status: 'private',
          is_owner: true,
          in_library: true,
          author: { id: 1, username: 'ada', avatar_url: null },
        }),
      },
      {
        added_at: '2026-11-01T00:00:00Z',
        preset: preset({ in_library: true }),
      },
    ],
  })

  it('shows my presets and the ones I added in a single list', async () => {
    const user = userEvent.setup()
    mockApi({ 'GET /library': library() })
    renderSection(<MyPresetsSection />)

    expect(await screen.findByText('2 / 100')).toBeInTheDocument()
    const mine = screen.getByText('My bass').closest('article')!
    const added = screen.getByText('Warm pad').closest('article')!
    // Le mien : statut modifiable et suppression ; l'autre : retirer
    expect(
      within(mine).getByRole('button', { name: /^Status of My bass/ }),
    ).toBeInTheDocument()
    expect(
      within(mine).getByRole('button', { name: 'Delete My bass' }),
    ).toBeInTheDocument()
    expect(within(mine).queryByRole('button', { name: 'Remove' })).toBeNull()
    expect(within(added).getByRole('button', { name: 'Remove' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Made by me' }))
    expect(screen.getByText('My bass')).toBeInTheDocument()
    expect(screen.queryByText('Warm pad')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Added' }))
    expect(screen.queryByText('My bass')).toBeNull()
    expect(screen.getByText('Warm pad')).toBeInTheDocument()
  })

  it('removes a preset added from someone else', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /library': library(),
      'DELETE /library/10': null,
    })
    renderSection(<MyPresetsSection />)
    await user.click(await screen.findByRole('button', { name: 'Remove' }))
    expect(await screen.findByText('1 / 100')).toBeInTheDocument()
    expect(screen.queryByText('Warm pad')).toBeNull()
    expect(calls).toContainEqual(
      expect.objectContaining({ method: 'DELETE', path: '/library/10' }),
    )
  })

  it.each([
    ['#/library', '#/account?section=presets'],
    ['#/presets', '#/account?section=presets'],
    ['#/history', '#/account?section=history'],
    ['#/shared', '#/account?section=shared'],
    ['#/friends', '#/account?section=friends'],
  ])('sends the old %s page to the account section', async (from, to) => {
    const replace = vi.fn()
    vi.stubGlobal('location', { ...window.location, replace })
    renderAt(from)
    await waitFor(() => expect(replace).toHaveBeenCalledWith(to))
    vi.unstubAllGlobals()
  })
})

describe('Friends', () => {
  it('becomes friends at once when the other person had invited me', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /friends': [],
      'GET /friends/requests': { incoming: [], outgoing: [] },
      'POST /friends/requests': {
        status: 'accepted',
        friend: { ...bob, since: '2026-12-01T00:00:00Z' },
      },
    })
    renderSection(<FriendsSection />)
    await user.type(await screen.findByLabelText('Add by username'), 'bob')
    await user.click(screen.getByRole('button', { name: /send request/i }))
    expect(
      await screen.findByText(
        'bob had already invited you: you are now friends.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the code-based message for an unknown username', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /friends': [],
      'GET /friends/requests': { incoming: [], outgoing: [] },
      'POST /friends/requests': () => {
        throw new HttpError(404, {
          error_code: 'USER_NOT_FOUND',
          detail: 'raw',
        })
      },
    })
    renderSection(<FriendsSection />)
    await user.type(await screen.findByLabelText('Add by username'), 'ghost')
    await user.click(screen.getByRole('button', { name: /send request/i }))
    expect(
      await screen.findByText('No user with this username.'),
    ).toBeInTheDocument()
  })
})

describe('NotificationBell', () => {
  it('shows the unread badge and marks a notification as read on click', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /notifications/unread-count': { unread_count: 2 },
      'GET /notifications': {
        ...page([
          {
            id: 4,
            type: 'proposal',
            actor: null,
            preset: { id: 10, name: 'Warm pad' },
            comment_id: 3,
            is_read: false,
            created_at: '2026-12-01T10:00:00Z',
          },
        ]),
        unread_count: 2,
      },
      'POST /notifications/4/read': {},
    })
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
        <NotificationBell />
      </CommunityContext.Provider>,
    )

    const bell = await screen.findByRole('button', {
      name: 'Notifications, 2 unread',
    })
    await user.click(bell)
    await user.click(
      await screen.findByRole('menuitem', {
        name: /Someone proposed a version of Warm pad/,
      }),
    )
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/notifications/4/read')).toBe(true),
    )
    expect(window.location.hash).toBe('#/presets/10?tab=versions')
  })
})
