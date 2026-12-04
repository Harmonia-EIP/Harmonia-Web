import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as api from '../api'
import FriendsSection from './FriendsSection'
import MyPresetsSection from './MyPresetsSection'
import SharedSection from './SharedSection'
import {
  HttpError,
  bob,
  mockApi,
  page,
  preset,
  renderAt,
  renderSection,
} from '../../../test/community'

vi.mock('../../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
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

  it('filters by status: Published and Shared', async () => {
    const user = userEvent.setup()
    const ada = { id: 1, username: 'ada', avatar_url: null }
    const item = (
      id: number,
      name: string,
      status: api.PresetStatus,
      owner: boolean,
    ) => ({
      added_at: '2026-11-02T00:00:00Z',
      preset: preset({
        id,
        name,
        status,
        is_owner: owner,
        in_library: true,
        author: owner ? ada : bob,
      }),
    })
    mockApi({
      'GET /library': {
        count: 4,
        limit: 100,
        items: [
          item(11, 'My private sketch', 'private', true),
          item(12, 'My published pad', 'published', true),
          item(13, 'My shared lead', 'shared', true),
          item(14, 'Bob shared bass', 'shared', false),
        ],
      },
    })
    renderSection(<MyPresetsSection />)
    await screen.findByText('My private sketch')
    const names = () =>
      screen
        .queryAllByRole('article')
        .map((a) => a.querySelector('h3, a')?.textContent)

    await user.click(screen.getByRole('button', { name: 'Published' }))
    expect(screen.getByText('My published pad')).toBeInTheDocument()
    expect(screen.queryByText('My private sketch')).toBeNull()
    expect(screen.queryByText('My shared lead')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Shared' }))
    // Les miens partagés et ceux qu'on m'a partagés
    expect(screen.getByText('My shared lead')).toBeInTheDocument()
    expect(screen.getByText('Bob shared bass')).toBeInTheDocument()
    expect(screen.queryByText('My published pad')).toBeNull()
    expect(names()).toHaveLength(2)
  })

  it('shows the AI model of a preset, like the history', async () => {
    mockApi({
      'GET /library': {
        count: 2,
        limit: 100,
        items: [
          {
            added_at: '2026-11-02T00:00:00Z',
            preset: preset({
              id: 11,
              name: 'Generated',
              model_name: 'Harmonia v3',
            }),
          },
          {
            added_at: '2026-11-01T00:00:00Z',
            preset: preset({ id: 12, name: 'Hand made' }),
          },
        ],
      },
    })
    renderSection(<MyPresetsSection />)
    const generated = (await screen.findByText('Generated')).closest('article')!
    expect(within(generated).getByText('Harmonia v3')).toBeInTheDocument()
    // Modèle inconnu : pas de pastille
    const manual = screen.getByText('Hand made').closest('article')!
    expect(within(manual).queryByText('Harmonia v3')).toBeNull()
  })

  it('says so when no preset has the chosen status', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /library': {
        count: 1,
        limit: 100,
        items: [
          {
            added_at: '2026-11-02T00:00:00Z',
            preset: preset({ status: 'private', is_owner: true }),
          },
        ],
      },
    })
    renderSection(<MyPresetsSection />)
    await user.click(await screen.findByRole('button', { name: 'Published' }))
    expect(
      screen.getByText('No published preset in your list.'),
    ).toBeInTheDocument()
  })

  it('shares a published preset with chosen friends, then sets it Shared', async () => {
    const user = userEvent.setup()
    const lib = library()
    lib.items[0].preset.status = 'published'
    const mine = (status: api.PresetStatus) => ({
      ...lib.items[0].preset,
      status,
    })
    const calls = mockApi({
      'GET /library': lib,
      'GET /presets/11/shares': [],
      'GET /friends': [{ ...bob, since: '2026-11-01T00:00:00Z' }],
      // Un preset publié reste publié quand on le partage
      'POST /presets/11/shares': mine('published'),
      'PUT /presets/11/status': mine('shared'),
    })
    renderSection(<MyPresetsSection />)

    await user.click(
      await screen.findByRole('button', { name: /^Status of My bass/ }),
    )
    await user.click(screen.getByRole('option', { name: /Shared/ }))
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Share with friends' }),
    )
    await user.click(await dialog.findByText('bob'))
    await user.click(
      dialog.getByRole('button', { name: 'Share with 1 friend' }),
    )

    expect(
      await screen.findByRole('button', { name: 'Status of My bass: Shared' }),
    ).toBeInTheDocument()
    expect(
      calls
        .filter((c) => c.method !== 'GET')
        .map((c) => [`${c.method} ${c.path}`, c.body]),
    ).toEqual([
      ['POST /presets/11/shares', { user_ids: [2] }],
      ['PUT /presets/11/status', { status: 'shared' }],
    ])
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

  it('accepts and declines received requests, cancels a sent one', async () => {
    const user = userEvent.setup()
    const dan = { id: 5, username: 'dan', avatar_url: null }
    const eve = { id: 6, username: 'eve', avatar_url: null }
    const zoe = { id: 7, username: 'zoe', avatar_url: null }
    let incoming = [
      { id: 9, user: dan, created_at: '2026-11-30T00:00:00Z' },
      { id: 10, user: eve, created_at: '2026-11-30T00:00:00Z' },
    ]
    let outgoing = [{ id: 11, user: zoe, created_at: '2026-11-29T00:00:00Z' }]
    let friends: unknown[] = []
    const calls = mockApi({
      'GET /friends': () => friends,
      'GET /friends/requests': () => ({ incoming, outgoing }),
      'POST /friends/requests/9/accept': () => {
        incoming = incoming.filter((r) => r.id !== 9)
        friends = [{ ...dan, since: '2026-12-01T00:00:00Z' }]
        return friends[0]
      },
      'POST /friends/requests/10/decline': () => {
        incoming = []
        return null
      },
      'DELETE /friends/requests/11': () => {
        outgoing = []
        return null
      },
    })
    renderSection(<FriendsSection />)

    const received = () =>
      within(screen.getByRole('region', { name: 'Requests received' }))
    const dan_ = (await screen.findByText('dan')).closest('li')!
    await user.click(within(dan_).getByRole('button', { name: 'Accept' }))
    const mine = within(screen.getByRole('region', { name: 'My friends' }))
    expect(await mine.findByText('dan')).toBeInTheDocument()

    await user.click(received().getByRole('button', { name: 'Decline' }))
    expect(
      await received().findByText('No pending requests.'),
    ).toBeInTheDocument()

    const sent = within(screen.getByRole('region', { name: 'Requests sent' }))
    await user.click(sent.getByRole('button', { name: 'Cancel' }))
    expect(
      await sent.findByText('No requests waiting for an answer.'),
    ).toBeInTheDocument()
    expect(
      calls
        .filter((c) => c.method !== 'GET')
        .map((c) => c.method + ' ' + c.path),
    ).toEqual([
      'POST /friends/requests/9/accept',
      'POST /friends/requests/10/decline',
      'DELETE /friends/requests/11',
    ])
  })

  it('reloads the requests when answering one fails', async () => {
    const user = userEvent.setup()
    let reloads = 0
    mockApi({
      'GET /friends': [],
      'GET /friends/requests': () => {
        reloads++
        return {
          incoming:
            reloads === 1
              ? [{ id: 9, user: bob, created_at: '2026-11-30T00:00:00Z' }]
              : [],
          outgoing: [],
        }
      },
      'POST /friends/requests/9/accept': () => {
        throw new HttpError(404, { error_code: 'NOT_FOUND', detail: 'gone' })
      },
    })
    renderSection(<FriendsSection />)
    await user.click(await screen.findByRole('button', { name: 'Accept' }))
    // La demande a disparu côté serveur : la liste se recharge
    expect(await screen.findByText('No pending requests.')).toBeInTheDocument()
    expect(reloads).toBe(2)
  })

  it('asks before removing a friend', async () => {
    const user = userEvent.setup()
    let friends = [{ ...bob, since: '2026-11-01T00:00:00Z' }]
    const calls = mockApi({
      'GET /friends': () => friends,
      'GET /friends/requests': { incoming: [], outgoing: [] },
      'DELETE /friends/2': () => {
        friends = []
        return null
      },
    })
    renderSection(<FriendsSection />)
    await user.click(await screen.findByRole('button', { name: 'Remove' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText('Remove bob?')).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Remove friend',
      }),
    )
    expect(await screen.findByText(/No friends yet\./)).toBeInTheDocument()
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

describe('Shared with me', () => {
  it('lists the presets friends shared with me, with pages', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/shared-with-me': (_: unknown, url: URL) =>
        url.searchParams.get('page') === '2'
          ? {
              ...page([preset({ id: 12, name: 'Page two pad' })]),
              page: 2,
              total: 21,
            }
          : { ...page([preset({ status: 'shared' })]), total: 21 },
    })
    renderSection(<SharedSection />)
    expect(await screen.findByText('Warm pad')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(await screen.findByText('Page two pad')).toBeInTheDocument()
    expect(calls.at(-1)?.url.searchParams.get('page')).toBe('2')
  })

  it('says so when nothing was shared', async () => {
    mockApi({ 'GET /presets/shared-with-me': page([]) })
    renderSection(<SharedSection />)
    expect(
      await screen.findByText('No preset has been shared with you yet.'),
    ).toBeInTheDocument()
  })
})
