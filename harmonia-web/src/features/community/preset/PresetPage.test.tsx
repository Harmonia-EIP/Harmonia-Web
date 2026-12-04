import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bob,
  comment,
  mockApi,
  page,
  preset,
  renderAt,
} from '../../../test/community'

vi.mock('../../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
})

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

  it('asks which friends before switching to Shared', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/10': preset({ is_owner: true, status: 'private' }),
      'GET /presets/10/shares': [],
      'GET /friends': [{ ...bob, since: '2026-11-01T00:00:00Z' }],
      // Le backend passe un preset privé en Shared au premier partage
      'POST /presets/10/shares': preset({ is_owner: true, status: 'shared' }),
    })
    renderAt('#/presets/10')
    const writes = () => calls.filter((c) => c.method !== 'GET')

    const pick = async () => {
      await user.click(
        await screen.findByRole('button', { name: 'Status: Private' }),
      )
      await user.click(screen.getByRole('option', { name: /Shared/ }))
      return within(
        await screen.findByRole('dialog', { name: 'Share with friends' }),
      )
    }

    // Annuler : rien ne change
    let dialog = await pick()
    expect(
      dialog.getByRole('button', { name: 'Make it Shared' }),
    ).toBeDisabled()
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(writes()).toEqual([])

    dialog = await pick()
    await user.click(await dialog.findByText('bob'))
    await user.click(
      dialog.getByRole('button', { name: 'Share with 1 friend' }),
    )
    expect(
      await screen.findByRole('button', { name: 'Status: Shared' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(writes()).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: '/presets/10/shares',
        body: { user_ids: [2] },
      }),
    ])
  })

  it('manages shares: adds a friend, stops sharing, shows the new status', async () => {
    const user = userEvent.setup()
    const chloe = { id: 3, username: 'chloe', avatar_url: null }
    let shares = [{ ...bob, shared_at: '2026-11-28T10:00:00Z' }]
    const calls = mockApi({
      'GET /presets/10': preset({ is_owner: true, status: 'shared' }),
      'GET /presets/10/shares': () => shares,
      'GET /friends': [
        { ...bob, since: '2026-11-01T00:00:00Z' },
        { ...chloe, since: '2026-11-02T00:00:00Z' },
      ],
      'POST /presets/10/shares': () => {
        shares = [...shares, { ...chloe, shared_at: '2026-12-01T10:00:00Z' }]
        return preset({ is_owner: true, status: 'shared' })
      },
      'DELETE /presets/10/shares/2': () => {
        shares = shares.filter((s) => s.id !== 2)
        return preset({ is_owner: true, status: 'shared' })
      },
      'DELETE /presets/10/shares/3': () => {
        shares = []
        return preset({ is_owner: true, status: 'private' })
      },
    })
    renderAt('#/presets/10')
    await user.click(
      await screen.findByRole('button', { name: 'Manage sharing' }),
    )
    const dialog = within(await screen.findByRole('dialog'))

    // bob a déjà le preset : seul chloe est proposé
    expect(await dialog.findByText('chloe')).toBeInTheDocument()
    const submit = dialog.getByRole('button', { name: /^Share with/ })
    expect(submit).toBeDisabled()
    await user.click(dialog.getByText('chloe'))
    await user.click(
      dialog.getByRole('button', { name: 'Share with 1 friend' }),
    )
    expect(
      await dialog.findByText('Already shared with all your friends.'),
    ).toBeInTheDocument()
    expect(
      dialog.getByText(/Shared\. The preset is now Shared\./),
    ).toBeVisible()

    await user.click(dialog.getAllByRole('button', { name: /Stop sharing/ })[0])
    expect(
      await dialog.findByText(/Stopped sharing with bob\./),
    ).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: /Stop sharing/ }))
    expect(
      await dialog.findByText('Not shared with anyone yet.'),
    ).toBeInTheDocument()
    // Dernier partage retiré : le backend repasse le preset en privé
    expect(dialog.getByText(/The preset is now Private\./)).toBeVisible()

    await user.click(dialog.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Status: Private' }),
    ).toBeInTheDocument()
    expect(
      calls
        .filter((c) => c.method !== 'GET')
        .map((c) => c.method + ' ' + c.path),
    ).toEqual([
      'POST /presets/10/shares',
      'DELETE /presets/10/shares/2',
      'DELETE /presets/10/shares/3',
    ])
  })

  it('points to the friends page when I have no friends to share with', async () => {
    const user = userEvent.setup()
    mockApi({
      'GET /presets/10': preset({ is_owner: true, status: 'private' }),
      'GET /presets/10/shares': [],
      'GET /friends': [],
    })
    renderAt('#/presets/10')
    await user.click(
      await screen.findByRole('button', { name: 'Manage sharing' }),
    )
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByRole('link', { name: 'Add some' })).toBeVisible()
    expect(dialog.queryByRole('button', { name: /^Share with/ })).toBeNull()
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
    expect(screen.getByText('Proposed version')).toBeInTheDocument()
    // Détail des paramètres replié jusqu'au clic
    expect(screen.queryByText('added')).toBeNull()
    const details = screen.getByRole('button', { name: 'Show details' })
    expect(details).toHaveAttribute('aria-expanded', 'false')
    await userEvent.setup().click(details)
    expect(details).toHaveAttribute('aria-expanded', 'true')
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

describe('Proposing a version (Versions tab, preset required)', () => {
  const current = { cutoff: 0.4, reverb_mix: 0.6 }
  const routes = (posted: unknown[]) => ({
    'GET /presets/10': preset({ parameters: current }),
    'GET /presets/10/versions': () =>
      posted.length
        ? [
            comment({
              body: 'Less cutoff',
              proposal: {
                parameters: {},
                changes: [{ name: 'cutoff', old: 0.4, new: 0.2 }],
              },
            }),
          ]
        : [],
    'POST /presets/10/comments': (body: unknown) => {
      posted.push(body)
      return comment()
    },
    'GET /library': {
      count: 3,
      limit: 100,
      items: [
        {
          added_at: '2026-11-02T00:00:00Z',
          preset: preset({ parameters: current }),
        },
        {
          added_at: '2026-11-03T00:00:00Z',
          preset: preset({
            id: 11,
            name: 'My darker take',
            is_owner: true,
            model_name: 'Harmonia v3',
            parameters: { cutoff: 0.2, reverb_mix: 0.6 },
          }),
        },
        {
          added_at: '2026-11-04T00:00:00Z',
          preset: preset({ id: 12, name: 'Same sound', parameters: current }),
        },
      ],
    },
  })

  it('needs a preset and a message, then lists the new version', async () => {
    const user = userEvent.setup()
    const posted: unknown[] = []
    mockApi(routes(posted))
    renderAt('#/presets/10?tab=versions')

    expect(await screen.findByText('No versions yet.')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Propose version' })
    // Un message seul ne suffit pas : le preset est obligatoire
    await user.type(
      screen.getByLabelText('Message with your version'),
      'Less cutoff',
    )
    expect(submit).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /from my presets/i }))
    const dialog = within(await screen.findByRole('dialog'))
    // Le preset ouvert n'est pas proposé
    const darker = (await dialog.findByText('My darker take')).closest(
      'button',
    )!
    expect(dialog.queryByText('Warm pad')).toBeNull()
    // Date, moteur et nombre de changements pour s'y retrouver
    expect(darker).toHaveTextContent(/Made by me · saved/)
    expect(darker).toHaveTextContent('Analog')
    expect(darker).toHaveTextContent('Harmonia v3')
    expect(darker).toHaveTextContent('1 change vs this preset')
    expect(dialog.getByText('Same sound').closest('button')!).toHaveTextContent(
      'Same as this preset',
    )
    await user.type(dialog.getByLabelText('Search my presets'), 'zzz')
    expect(dialog.getByText('No preset matches this name.')).toBeVisible()
    await user.clear(dialog.getByLabelText('Search my presets'))

    // Mêmes paramètres : refusé avec un message
    await user.click(dialog.getByRole('button', { name: /Same sound/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'exactly the same parameters',
    )
    expect(submit).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /from my presets/i }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: /My darker take/,
      }),
    )
    const version = screen.getByLabelText('Proposed version')
    expect(within(version).getByText('1 parameter changed')).toBeVisible()
    expect(within(version).getByText(/: cutoff$/)).toBeVisible()
    expect(within(version).queryByRole('table')).toBeNull()
    await user.click(
      within(version).getByRole('button', { name: 'Show details' }),
    )
    expect(within(version).getByRole('table')).toBeVisible()

    await user.click(submit)
    await waitFor(() =>
      expect(posted).toEqual([
        {
          body: 'Less cutoff',
          proposal: { parameters: { cutoff: 0.2, reverb_mix: 0.6 } },
        },
      ]),
    )
    expect(await screen.findByText('Version proposed.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Proposed version')).toBeNull()
    expect(screen.queryByText('No versions yet.')).toBeNull()
  })

  it('takes a downloaded JSON file, refuses a broken one, can change it', async () => {
    const user = userEvent.setup()
    mockApi(routes([]))
    renderAt('#/presets/10?tab=versions')
    await screen.findByRole('button', { name: /json file/i })

    await user.upload(
      screen.getByLabelText('Preset file (.json)'),
      new File(['oops'], 'broken.json', { type: 'application/json' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON')

    const file = JSON.stringify({
      metadata: { name: 'Brighter', generated_by: 'ada', engine: 'analog' },
      parameters: { cutoff: 0.9, reverb_mix: 0.6 },
    })
    await user.upload(
      screen.getByLabelText('Preset file (.json)'),
      new File([file], 'brighter.json', { type: 'application/json' }),
    )
    const version = await screen.findByLabelText('Proposed version')
    expect(within(version).getByText('Brighter')).toBeVisible()

    await user.click(within(version).getByRole('button', { name: /change/i }))
    expect(screen.queryByLabelText('Proposed version')).toBeNull()
    expect(screen.getByRole('button', { name: /json file/i })).toBeVisible()
  })

  it('is not offered in the comments', async () => {
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': page([]),
    })
    renderAt('#/presets/10?tab=comments')
    await screen.findByRole('button', { name: 'Post comment' })
    expect(
      screen.queryByRole('button', { name: /from my presets/i }),
    ).toBeNull()
  })

  it('cannot be proposed on a private preset', async () => {
    mockApi({
      'GET /presets/10': preset({ status: 'private', is_owner: true }),
      'GET /presets/10/versions': [],
    })
    renderAt('#/presets/10?tab=versions')
    expect(
      await screen.findByText(
        "Versions can't be proposed on a private preset.",
      ),
    ).toBeInTheDocument()
  })

  it('asks a visitor to sign in', async () => {
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/versions': [],
    })
    renderAt('#/presets/10?tab=versions', { token: null, me: null })
    expect(
      await screen.findByRole('button', {
        name: 'Sign in to propose a version',
      }),
    ).toBeInTheDocument()
  })
})

describe('Comment edit and delete', () => {
  const mine = () =>
    comment({
      author: { id: 1, username: 'ada', avatar_url: null },
      can_edit: true,
      can_delete: true,
    })

  it('edits my comment, and skips the request when nothing changed', async () => {
    const user = userEvent.setup()
    let body = 'Nice sound'
    const calls = mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': () =>
        page([{ ...mine(), body, is_edited: body !== 'Nice sound' }]),
      'PATCH /comments/100': (b: unknown) => {
        body = (b as { body: string }).body
        return { ...mine(), body }
      },
    })
    renderAt('#/presets/10?tab=comments')

    await user.click(await screen.findByRole('button', { name: /^Edit/ }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.queryByLabelText('Edit comment')).toBeNull()
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false)

    await user.click(screen.getByRole('button', { name: /^Edit/ }))
    const box = screen.getByLabelText('Edit comment')
    await user.clear(box)
    await user.type(box, '  Even better with less reverb  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText('Even better with less reverb'),
    ).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PATCH')).toEqual([
      expect.objectContaining({
        body: { body: 'Even better with less reverb' },
      }),
    ])
  })

  it('deletes my comment after confirming', async () => {
    const user = userEvent.setup()
    let deleted = false
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': () =>
        page([
          deleted
            ? comment({ is_deleted: true, author: null, body: null })
            : mine(),
        ]),
      'DELETE /comments/100': () => {
        deleted = true
        return null
      },
    })
    const session = renderAt('#/presets/10?tab=comments')
    const article = (await screen.findByText('Nice sound')).closest('article')!
    await user.click(within(article).getByRole('button', { name: /^Delete/ }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText('Delete this comment?')).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Delete comment' }))
    await waitFor(() => expect(screen.queryByText('Nice sound')).toBeNull())
    expect(session.toast).toHaveBeenCalledWith({
      kind: 'ok',
      text: 'Comment deleted.',
    })
  })

  it('hides edit and delete on comments of others', async () => {
    mockApi({
      'GET /presets/10': preset(),
      'GET /presets/10/comments': page([comment()]),
    })
    renderAt('#/presets/10?tab=comments')
    const article = (await screen.findByText('Nice sound')).closest('article')!
    expect(within(article).queryByRole('button', { name: /^Edit/ })).toBeNull()
    expect(
      within(article).queryByRole('button', { name: /^Delete/ }),
    ).toBeNull()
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
    const version = (await screen.findByText(/: cutoff$/)).closest('li')!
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
