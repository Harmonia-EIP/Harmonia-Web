import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import type { Profile } from './accountApi'
import { paramTip } from './paramInfo'
import {
  applyInterface,
  getPrefs,
  readableAccent,
  setPrefs,
  showsTip,
  syncPalette,
} from './preferences'

vi.mock('./WavesCanvas', () => ({ default: () => null }))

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

/** Faux backend : profil, rôle, palette ; garde les appels. */
function mockBackend() {
  const calls: { method: string; path: string; body: unknown }[] = []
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
            palette,
            last_color_id: 1,
            history: [],
          }),
        )
      }
      if (url.pathname === '/profile/1' && method === 'GET') {
        return new Response(JSON.stringify({ role: 'USER' }))
      }
      if (url.pathname === '/profile/1/palette') {
        return new Response(
          JSON.stringify({ user_id: 1, palette, last_color_id: 2 }),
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
    expect(showsTip('none', 'audio')).toBe(false)
  })

  it('lightens colours too dark to read on the site background', () => {
    const [r, g, b] = readableAccent('#000080')
    expect(r + g + b).toBeGreaterThan(128 * 3)
    // Une couleur déjà lisible ne change pas
    expect(readableAccent('#4ea1ff')).toEqual([78, 161, 255])
  })

  it('applies the account colour only when signed in', () => {
    setPrefs({ colour: 2, palette: ['#ff0000', '#00ff00', '#0000ff'] })
    applyInterface(getPrefs(), false)
    expect(accentVar()).toBe('')
    applyInterface(getPrefs(), true)
    expect(accentVar()).toBe('0 255 0')
    expect(document.documentElement.dataset.tooltips).toBe('all')
  })

  it('follows the colour picked in the plugin, unless the site blue is used', () => {
    syncPalette(palette, 3)
    expect(getPrefs()).toMatchObject({
      colour: 0,
      palette: ['#FF3B5C', '#22E58A', '#000080'],
    })
    setPrefs({ colour: 1 })
    syncPalette(palette, 3)
    expect(getPrefs().colour).toBe(3)
  })

  it('ignores a corrupted stored value', () => {
    setPrefs({ tooltips: 'loud' as never, colour: 9 })
    expect(getPrefs()).toMatchObject({ tooltips: 'all', colour: 0 })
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

  it('switches the interface to a colour of the account palette', async () => {
    const user = userEvent.setup()
    const calls = mockBackend()
    signedInAt('#/settings?tab=appearance')

    // Palette du compte chargée depuis /profile/me
    const green = await screen.findByRole('radio', { name: /colour 2/i })
    expect(accentVar()).toBe('')

    await user.click(green)
    expect(green).toBeChecked()
    expect(accentVar()).toBe('34 229 138')
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PUT',
        path: '/profile/1/palette',
        body: { last_color_id: 2 },
      }),
    )

    // Retour au bleu du site : rien n'est envoyé au compte
    const sent = calls.length
    await user.click(screen.getByRole('radio', { name: /harmonia blue/i }))
    expect(accentVar()).toBe('')
    expect(calls.length).toBe(sent)
  })

  it('shows only the tooltips allowed by the chosen level', async () => {
    const user = userEvent.setup()
    mockBackend()
    signedInAt('#/settings?tab=tooltips')

    const audio = await screen.findByText('Cutoff · sound parameter')
    const ui = screen.getByText('Adds · interface')

    await user.hover(ui)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      /added to a list/,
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

    await user.click(screen.getByRole('radio', { name: /^none/i }))
    await user.hover(audio)
    expect(screen.queryByRole('tooltip')).toBeNull()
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
