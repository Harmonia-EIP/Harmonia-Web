import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as api from './accountApi'
import { getPrefs } from './preferences'
import { useAction } from './useAction'
import { useAuth } from './useAuth'

const profile: api.Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}

describe('useAction', () => {
  it('shows the returned success message', async () => {
    const { result } = renderHook(() => useAction())
    await act(() => result.current.run(async () => 'Saved.'))
    expect(result.current.notice).toEqual({ kind: 'ok', text: 'Saved.' })
    expect(result.current.busy).toBe(false)
  })

  it('shows the error message', async () => {
    const { result } = renderHook(() => useAction())
    await act(() =>
      result.current.run(async () => {
        throw new Error('Nope')
      }),
    )
    expect(result.current.notice).toEqual({ kind: 'error', text: 'Nope' })
  })

  it('ignores a second run while the first is in progress', async () => {
    const { result } = renderHook(() => useAction())
    let release!: () => void
    const fn = vi.fn(
      () => new Promise<void>((resolve) => (release = () => resolve())),
    )

    await act(async () => {
      // Deux clics dans le même rendu
      void result.current.run(fn)
      void result.current.run(fn)
    })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(result.current.busy).toBe(true)

    await act(async () => release())
    expect(result.current.busy).toBe(false)
  })
})

describe('useAuth', () => {
  it('starts signed out', () => {
    const { result } = renderHook(() => useAuth())
    expect(result.current.session).toBeNull()
    expect(result.current.profile).toBeNull()
  })

  it('signs in, fetches the profile and persists the session', async () => {
    vi.spyOn(api, 'signIn').mockResolvedValue({ token: 'tok' })
    vi.spyOn(api, 'getAccount').mockResolvedValue({
      ...profile,
      created_at: '2026-01-01T00:00:00Z',
      palette: [
        { id: 1, color: '#FF0000' },
        { id: 2, color: '#00FF00' },
        { id: 3, color: '#0000FF' },
      ],
      last_color_id: 2,
      history: [],
    })

    const { result } = renderHook(() => useAuth())
    await act(() => result.current.signIn('ada', 'pw'))

    expect(result.current.profile).toEqual(profile)
    expect(JSON.parse(localStorage.getItem('harmonia.session')!)).toEqual({
      token: 'tok',
      profile,
    })
    // Palette du compte (partagée avec le plugin) recopiée dans les réglages
    expect(getPrefs().palette).toEqual(['#FF0000', '#00FF00', '#0000FF'])
  })

  it('signs out when the stored token is rejected', async () => {
    localStorage.setItem(
      'harmonia.session',
      JSON.stringify({ token: 'old', profile }),
    )
    vi.spyOn(api, 'getAccount').mockRejectedValue(
      new api.ApiError(401, 'Expired'),
    )

    const { result } = renderHook(() => useAuth())
    expect(result.current.profile).toEqual(profile)

    await waitFor(() => expect(result.current.session).toBeNull())
    expect(localStorage.getItem('harmonia.session')).toBeNull()
  })

  it('keeps the session on a network error', async () => {
    localStorage.setItem(
      'harmonia.session',
      JSON.stringify({ token: 'tok', profile }),
    )
    const getAccount = vi
      .spyOn(api, 'getAccount')
      .mockRejectedValue(new api.ApiError(0, 'offline'))

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(getAccount).toHaveBeenCalled())
    expect(result.current.session).not.toBeNull()
  })

  it('ignores a corrupted stored session', () => {
    localStorage.setItem('harmonia.session', '{oops')
    const { result } = renderHook(() => useAuth())
    expect(result.current.session).toBeNull()
  })
})
