import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../app/App'
import type { Profile } from '../../lib/api/account'
import { paramTip } from '../../lib/paramInfo'
import {
  applyInterface,
  getPrefs,
  readableAccent,
  setPrefs,
  showsTip,
  syncServerPrefs,
} from '../../lib/preferences'

vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

const profile: Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}

const palette = [
  { id: 1, color: '#FF3B5C' },
  { id: 2, color: '#22E58A' },
  { id: 3, color: '#000080' },
]

/**
 * Faux backend : profil, rôle, palette (avec état, comme le vrai) ; garde les
 * appels. `refusePalette` : PUT palette répond 403 NO_PERMISSION.
 */
function mockBackend({ refusePalette = false, tooltipMode = 'all' } = {}) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const stored = palette.map((p) => ({ ...p }))
  let lastColorId = 1
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input)
      const method = init.method ?? 'GET'
      const body = init.body ? JSON.parse(init.body as string) : undefined
      calls.push({ method, path: url.pathname, body })
      if (url.pathname === '/profile/me') {
        return new Response(
          JSON.stringify({
            ...profile,
            created_at: '2026-01-01T00:00:00Z',
            palette: stored,
            last_color_id: lastColorId,
            tooltip_mode: tooltipMode,
            history: [],
          }),
        )
      }
      if (url.pathname === '/profile/1' && method === 'GET') {
        return new Response(JSON.stringify({ role: 'USER' }))
      }
      if (url.pathname === '/profile/1/palette') {
        if (refusePalette) {
          return new Response(
            JSON.stringify({ error_code: 'NO_PERMISSION', detail: 'No' }),
            { status: 403 },
          )
        }
        const b = body as {
          colors?: { id: number; color: string }[]
          last_color_id?: number
          tooltip_mode?: string
        }
        for (const c of b.colors ?? []) stored[c.id - 1].color = c.color
        if (b.last_color_id) lastColorId = b.last_color_id
        if (b.tooltip_mode) tooltipMode = b.tooltip_mode
        return new Response(
          JSON.stringify({
            user_id: 1,
            palette: stored,
            last_color_id: lastColorId,
            tooltip_mode: tooltipMode,
          }),
        )
      }
      return new Response(JSON.stringify({ detail: 'Not found' }), {
        status: 404,
      })
    }),
  )
  return calls
}

function signedInAt(hash: string) {
  localStorage.setItem(
    'harmonia.session',
    JSON.stringify({ token: 'tok', profile }),
  )
  window.location.hash = hash
  return render(<App />)
}

const accentVar = () =>
  document.documentElement.style.getPropertyValue('--hm-accent-rgb')

describe('preferences', () => {
  it('filters tooltips by level, like the plugin', () => {
    expect(showsTip('all', 'interface')).toBe(true)
    expect(showsTip('audio', 'audio')).toBe(true)
    expect(showsTip('audio', 'interface')).toBe(false)
    expect(showsTip('header', 'interface')).toBe(true)
    expect(showsTip('header', 'audio')).toBe(false)
    expect(showsTip('none', 'audio')).toBe(false)
    expect(showsTip('none', 'interface')).toBe(false)
  })

  it('lightens colours too dark to read on the site background', () => {
    const [r, g, b] = readableAccent('#000080')
    expect(r + g + b).toBeGreaterThan(128 * 3)
    // Une couleur déjà lisible ne change pas
    expect(readableAccent('#4ea1ff')).toEqual([78, 161, 255])
  })

  it('applies the selected plugin colour only when signed in', () => {
    setPrefs({ active: 2, palette: ['#ff0000', '#00ff00', '#0000ff'] })
    applyInterface(getPrefs(), false)
    expect(accentVar()).toBe('')
    applyInterface(getPrefs(), true)
    expect(accentVar()).toBe('0 255 0')
    expect(document.documentElement.dataset.tooltips).toBe('all')
  })

  it('copies the palette and selected colour returned by the API', () => {
    syncServerPrefs({ palette, last_color_id: 3, tooltip_mode: 'header' })
    expect(getPrefs()).toMatchObject({
      active: 3,
      palette: ['#FF3B5C', '#22E58A', '#000080'],
      tooltips: 'header',
    })
    // Palette incomplète : couleurs par défaut du backend ; mode absent ou
    // inconnu (ancien backend) : le choix local reste
    syncServerPrefs({
      palette: [{ id: 2, color: '#123456' }],
      last_color_id: null,
    })
    syncServerPrefs({ palette, last_color_id: 1, tooltip_mode: 'loud' })
    expect(getPrefs()).toMatchObject({ active: 1, tooltips: 'header' })
    syncServerPrefs({
      palette: [{ id: 2, color: '#123456' }],
      last_color_id: null,
    })
    expect(getPrefs()).toMatchObject({
      active: 1,
      palette: ['#00D4FF', '#123456', '#9AA5B8'],
    })
  })

  it('ignores a corrupted stored value', () => {
    setPrefs({ tooltips: 'loud' as never, active: 9 })
    expect(getPrefs()).toMatchObject({ tooltips: 'all', active: 1 })
  })
})

describe('paramTip', () => {
  it('explains analog, DX7 operator and unknown parameters', () => {
    expect(paramTip('filter_cutoff')).toMatch(/filter starts/)
    expect(paramTip('dx7_op3_eg_rate_2')).toBe(
      'Operator 3 envelope rate 2 (0–99).',
    )
    expect(paramTip('dx7_op6_output_level')).toMatch(/^Operator 6: volume/)
    expect(paramTip('mystery_knob')).toBeUndefined()
  })
})

describe('Settings page', () => {
  it('is linked from the account page, above Sign out', async () => {
    mockBackend()
    signedInAt('#/account')

    const settings = await screen.findByRole('link', { name: 'Settings' })
    const signOut = screen.getByRole('button', { name: 'Sign out' })
    expect(settings).toHaveAttribute('href', '#/settings')
    expect(
      settings.compareDocumentPosition(signOut) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    // Les formulaires du compte ont quitté la page compte
    expect(screen.queryByRole('tab', { name: /password/i })).toBeNull()
  })

  it('shows the account forms', async () => {
    const user = userEvent.setup()
    mockBackend()
    signedInAt('#/settings')

    expect(
      await screen.findByRole('heading', { name: 'Settings', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /profile/i })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(screen.getByRole('tab', { name: /password/i }))
    expect(await screen.findByText(/pick something long/i)).toBeInTheDocument()
    expect(window.location.hash).toBe('#/settings?tab=password')
  })

  it('uses the plugin colour and selects another one', async () => {
    const user = userEvent.setup()
    const calls = mockBackend()
    signedInAt('#/settings?tab=colours')

    // Dès la connexion, le site prend palette[last_color_id]
    const red = await screen.findByRole('radio', { name: /colour 1/i })
    await waitFor(() => expect(accentVar()).toBe('255 59 92'))
    expect(red).toBeChecked()

    await user.click(screen.getByRole('radio', { name: /colour 2/i }))
    expect(accentVar()).toBe('34 229 138')
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/profile/1/palette',
        body: { last_color_id: 2 },
      }),
    )
    expect(getPrefs().active).toBe(2)
  })

  it('sends an edited colour only when it is saved', async () => {
    const user = userEvent.setup()
    const calls = mockBackend()
    signedInAt('#/settings?tab=colours')

    const picker = await screen.findByLabelText('Edit colour 1')
    fireEvent.input(picker, { target: { value: '#123456' } })
    fireEvent.input(picker, { target: { value: '#abcdef' } })
    // Rien n'est envoyé pendant le réglage
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Colour 1 saved.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([
      {
        method: 'PUT',
        path: '/profile/1/palette',
        body: { colors: [{ id: 1, color: '#ABCDEF' }] },
      },
    ])
    // La palette affichée est celle renvoyée par l'API
    expect(getPrefs().palette?.[0]).toBe('#ABCDEF')
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('edits a colour from its hex code or a suggested colour', async () => {
    const user = userEvent.setup()
    const calls = mockBackend()
    signedInAt('#/settings?tab=colours')

    const hex = await screen.findByLabelText('Hex code of colour 1')
    await user.clear(hex)
    await user.type(hex, 'ff00a') // incomplet : rien ne change
    expect(hex).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Not saved')).toBeNull()
    await user.type(hex, 'a')
    expect(screen.getByText('Not saved')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Use #22E58A' }))
    expect(screen.getByRole('button', { name: 'Use #22E58A' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Colour 1 saved.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([
      {
        method: 'PUT',
        path: '/profile/1/palette',
        body: { colors: [{ id: 1, color: '#22E58A' }] },
      },
    ])
  })

  it('cancels an edit without sending anything', async () => {
    const user = userEvent.setup()
    const calls = mockBackend()
    signedInAt('#/settings?tab=colours')

    const picker = await screen.findByLabelText('Edit colour 1')
    fireEvent.input(picker, { target: { value: '#123456' } })
    expect(screen.getAllByText('#123456').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('#123456')).toBeNull()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('goes back to the previous colour when the API refuses', async () => {
    const user = userEvent.setup()
    mockBackend({ refusePalette: true })
    signedInAt('#/settings?tab=colours')

    await user.click(await screen.findByRole('radio', { name: /colour 3/i }))
    expect(
      await screen.findByText("You don't have permission to do this."),
    ).toBeInTheDocument()
    expect(getPrefs().active).toBe(1)
    expect(screen.getByRole('radio', { name: /colour 1/i })).toBeChecked()
  })

  it('shows only the tooltips allowed by the chosen level', async () => {
    const user = userEvent.setup()
    mockBackend()
    signedInAt('#/settings?tab=tooltips')

    const audio = await screen.findByText('Cutoff · sound parameter')
    const ui = screen.getByText('Adds · interface')

    await user.hover(ui)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      /added this preset/,
    )
    await user.unhover(ui)

    await user.click(
      screen.getByRole('radio', { name: /sound parameters only/i }),
    )
    expect(getPrefs().tooltips).toBe('audio')
    await user.hover(ui)
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.hover(audio)
    expect(screen.getByRole('tooltip')).toHaveTextContent(/filter starts/)
    await user.unhover(audio)

    await user.click(screen.getByRole('radio', { name: /interface only/i }))
    expect(getPrefs().tooltips).toBe('header')
    await user.hover(audio)
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.hover(ui)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      /added this preset/,
    )
    await user.unhover(ui)

    await user.click(screen.getByRole('radio', { name: /^none/i }))
    await user.hover(ui)
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.hover(audio)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('takes the tooltip mode of the account and saves a new one on it', async () => {
    const user = userEvent.setup()
    const calls = mockBackend({ tooltipMode: 'audio' })
    signedInAt('#/settings?tab=tooltips')

    // Choisi dans le plugin ou un autre navigateur : le site le suit
    const audioOnly = await screen.findByRole('radio', {
      name: /sound parameters only/i,
    })
    await waitFor(() => expect(audioOnly).toBeChecked())
    expect(getPrefs().tooltips).toBe('audio')

    await user.click(screen.getByRole('radio', { name: /interface only/i }))
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/profile/1/palette',
        body: { tooltip_mode: 'header' },
      }),
    )
    expect(getPrefs().tooltips).toBe('header')
  })

  it('goes back to the previous tooltip mode when the API refuses', async () => {
    const user = userEvent.setup()
    mockBackend({ refusePalette: true })
    signedInAt('#/settings?tab=tooltips')
    await user.click(await screen.findByRole('radio', { name: /^none/i }))
    await waitFor(() => expect(getPrefs().tooltips).toBe('all'))
    expect(screen.getByRole('radio', { name: /all tooltips/i })).toBeChecked()
  })

  it('asks to sign in when signed out', async () => {
    mockBackend()
    window.location.hash = '#/settings'
    render(<App />)
    expect(
      await screen.findByText(/sign in to change your profile/i),
    ).toBeInTheDocument()
  })
})
