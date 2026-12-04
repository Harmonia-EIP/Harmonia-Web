import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../app/App'
import type { Profile } from '../../lib/api/account'

vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

const profile: Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}

const entry = (over: Record<string, unknown> = {}) => ({
  id: 5,
  name: 'Dark bass',
  type: 'generate',
  parameters: { filter_cutoff: 0.3, reverb_mix: 0.5, label: 'x' },
  model_id: null,
  model_name: null,
  created_at: '2026-11-30T10:00:00Z',
  last_used_at: null,
  ...over,
})

type Call = { method: string; path: string; body: unknown }

/** Faux backend : compte avec historique, tags, amis, création de preset. */
function mockBackend({
  history = [entry()],
  failPublish = false,
}: { history?: unknown[]; failPublish?: boolean } = {}) {
  const calls: Call[] = []
  let status = 'private'
  const preset = () => ({
    id: 42,
    name: 'Dark bass',
    status,
    tags: [],
    author: { id: 1, username: 'ada', avatar_url: null },
    saves_count: 0,
    rating_avg: null,
    rating_count: 0,
    is_remix: false,
    remix_of: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    description: null,
    parameters: {},
    is_owner: true,
    in_library: true,
    my_rating: null,
  })
  const json = (body: unknown, init?: ResponseInit) =>
    new Response(JSON.stringify(body), init)

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input)
      const method = init.method ?? 'GET'
      const body = init.body ? JSON.parse(init.body as string) : undefined
      calls.push({ method, path: url.pathname, body })
      const key = `${method} ${url.pathname}`
      switch (key) {
        case 'GET /profile/me':
          return json({
            ...profile,
            created_at: '2026-01-01T00:00:00Z',
            palette: [],
            last_color_id: 1,
            history,
          })
        case 'GET /profile/1':
          return json({ role: 'USER' })
        case 'GET /presets/tags':
          return json([{ slug: 'bass', label: 'Bass' }])
        case 'GET /friends':
          return json([
            {
              id: 2,
              username: 'bob',
              avatar_url: null,
              since: '2026-11-01T00:00:00Z',
            },
          ])
        case 'POST /presets':
          return json(preset(), { status: 201 })
        case 'PUT /presets/42/status':
          if (failPublish)
            return json(
              { error_code: 'NO_PERMISSION', detail: 'No' },
              { status: 403 },
            )
          status = body.status
          return json(preset())
        case 'POST /presets/42/shares':
          status = 'shared'
          return json(preset())
        case 'GET /notifications/unread-count':
          return json({ count: 0 })
      }
      return json({ detail: 'Not found' }, { status: 404 })
    }),
  )
  return calls
}

async function openSaveDialog(name = 'Dark bass') {
  const user = userEvent.setup()
  localStorage.setItem(
    'harmonia.session',
    JSON.stringify({ token: 'tok', profile }),
  )
  window.location.hash = '#/account?section=history'
  render(<App />)
  // App complète : au premier test, avec toute la suite en parallèle, le
  // premier affichage peut dépasser la seconde d'attente par défaut
  await user.click(
    await screen.findByRole(
      'button',
      { name: new RegExp(name) },
      { timeout: 5000 },
    ),
  )
  await user.click(screen.getByRole('button', { name: 'Save to My presets' }))
  const dialog = await screen.findByRole('dialog', {
    name: 'Save to My presets',
  })
  return { user, dialog: within(dialog) }
}

const writes = (calls: Call[]) => calls.filter((c) => c.method !== 'GET')

describe('Save a generation from the history', () => {
  it('adds it to My presets as a private preset', async () => {
    const calls = mockBackend()
    const { user, dialog } = await openSaveDialog()

    expect(dialog.getByLabelText(/^Name/)).toHaveValue('Dark bass')
    await user.click(dialog.getByText('Bass'))
    await user.click(dialog.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByRole('link', { name: /Open preset · Private/ }),
    ).toHaveAttribute('href', '#/presets/42')
    expect(writes(calls)).toEqual([
      {
        method: 'POST',
        path: '/presets',
        body: {
          name: 'Dark bass',
          // Seules les valeurs numériques deviennent des paramètres
          parameters: { filter_cutoff: 0.3, reverb_mix: 0.5 },
          tags: ['bass'],
        },
      },
    ])
  })

  it('keeps the AI model of the generation on the preset', async () => {
    const calls = mockBackend({
      history: [entry({ model_id: 'charter_v1', model_name: 'Harmonia v3' })],
    })
    const { user, dialog } = await openSaveDialog()
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await screen.findByRole('link', { name: /Open preset/ })
    expect(writes(calls)[0].body).toMatchObject({
      model_id: 'charter_v1',
      model_name: 'Harmonia v3',
    })
  })

  it('publishes it right away', async () => {
    const calls = mockBackend()
    const { user, dialog } = await openSaveDialog()

    await user.click(dialog.getByText('Published'))
    expect(dialog.getByRole('radio', { name: /Published/ })).toBeChecked()
    await user.click(dialog.getByRole('button', { name: 'Save and publish' }))

    expect(
      await screen.findByRole('link', { name: /Open preset · Published/ }),
    ).toBeInTheDocument()
    expect(writes(calls).map((c) => `${c.method} ${c.path}`)).toEqual([
      'POST /presets',
      'PUT /presets/42/status',
    ])
    expect(writes(calls)[1].body).toEqual({ status: 'published' })
  })

  it('shares a refined sound with the chosen friends', async () => {
    const calls = mockBackend({
      history: [entry({ name: 'Soft keys', type: 'refine' })],
    })
    const { user, dialog } = await openSaveDialog('Soft keys')

    await user.click(dialog.getByText('Shared'))
    const save = dialog.getByRole('button', { name: 'Save and share' })
    expect(save).toBeDisabled() // au moins un ami
    await user.click(await dialog.findByText('bob'))
    await user.click(save)

    expect(
      await screen.findByRole('link', { name: /Open preset · Shared/ }),
    ).toBeInTheDocument()
    expect(writes(calls)).toEqual([
      expect.objectContaining({ method: 'POST', path: '/presets' }),
      { method: 'POST', path: '/presets/42/shares', body: { user_ids: [2] } },
    ])
  })

  it('keeps the saved preset when publishing is refused', async () => {
    mockBackend({ failPublish: true })
    const { user, dialog } = await openSaveDialog()

    await user.click(dialog.getByText('Published'))
    await user.click(dialog.getByRole('button', { name: 'Save and publish' }))

    expect(
      await dialog.findByText(/Saved to My presets as Private/),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: /Open preset · Private/ }),
      ).toBeInTheDocument(),
    )
  })
})

describe('Download a generation', () => {
  it('downloads it as a plugin preset file', async () => {
    const user = userEvent.setup()
    mockBackend()
    let blob: Blob | undefined
    URL.createObjectURL = vi.fn((b: Blob) => {
      blob = b
      return 'blob:x'
    })
    URL.revokeObjectURL = vi.fn()
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    localStorage.setItem(
      'harmonia.session',
      JSON.stringify({ token: 'tok', profile }),
    )
    window.location.hash = '#/account?section=history'
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /Dark bass/ }))
    await user.click(screen.getByRole('button', { name: 'Download JSON' }))

    expect(click).toHaveBeenCalledOnce()
    expect(JSON.parse(await blob!.text())).toEqual({
      metadata: { name: 'Dark bass', generated_by: 'ada', engine: 'analog' },
      parameters: { filter_cutoff: 0.3, reverb_mix: 0.5 },
    })
    click.mockRestore()
  })
})

describe('Account page sections', () => {
  it('shrinks the profile and opens a section below it', async () => {
    const user = userEvent.setup()
    mockBackend()
    localStorage.setItem(
      'harmonia.session',
      JSON.stringify({ token: 'tok', profile }),
    )
    window.location.hash = '#/account'
    const { container } = render(<App />)

    const hero = await screen.findByRole('heading', { name: 'ada', level: 1 })
    const header = hero.closest('header')!
    const overview = container.querySelector('.ac-overview')!
    expect(header).not.toHaveClass('is-compact')
    expect(overview).toHaveAttribute('data-open', 'true')

    // Onglets : My presets en premier, la galerie reste une page
    const tabs = within(screen.getByRole('navigation', { name: 'My space' }))
    expect(tabs.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'My presets',
      'History',
      'Shared with me',
      'Friends',
      'Gallery',
    ])
    expect(tabs.getByRole('link', { name: 'Gallery' })).toHaveAttribute(
      'href',
      '#/gallery',
    )

    await user.click(tabs.getByRole('link', { name: 'History' }))
    expect(
      await screen.findByRole('heading', { name: 'History', level: 2 }),
    ).toBeInTheDocument()
    expect(window.location.hash).toBe('#/account?section=history')
    expect(header).toHaveClass('is-compact')
    expect(overview).toHaveAttribute('data-open', 'false')

    // Re-cliquer l'onglet ouvert : retour à la vue d'ensemble
    await user.click(tabs.getByRole('link', { name: 'History' }))
    await waitFor(() => expect(header).not.toHaveClass('is-compact'))
    expect(
      screen.queryByRole('heading', { name: 'History', level: 2 }),
    ).toBeNull()
  })
})
