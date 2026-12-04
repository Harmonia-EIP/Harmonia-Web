import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import AuthModal from './AuthModal'
import type { useAuth } from './useAuth'

type Auth = ReturnType<typeof useAuth>

// Le canvas animé n'a pas de contexte 2D dans jsdom.
vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

describe('AuthModal', () => {
  const makeAuth = (over: Partial<Auth> = {}) =>
    ({
      session: null,
      profile: null,
      signIn: vi.fn().mockResolvedValue(undefined),
      signUp: vi.fn().mockResolvedValue(undefined),
      signOut: vi.fn(),
      setProfile: vi.fn(),
      ...over,
    }) as Auth

  it('signs in with trimmed credentials', async () => {
    const user = userEvent.setup()
    const auth = makeAuth()
    const onSuccess = vi.fn()
    render(<AuthModal auth={auth} onClose={() => {}} onSuccess={onSuccess} />)

    await user.type(screen.getByLabelText('Username or email'), '  ada ')
    await user.type(screen.getByLabelText('Password'), 'pw')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(auth.signIn).toHaveBeenCalledWith('ada', 'pw')
  })

  it('shows the server error', async () => {
    const user = userEvent.setup()
    const auth = makeAuth({
      signIn: vi.fn().mockRejectedValue(new Error('Invalid credentials')),
    })
    render(<AuthModal auth={auth} onClose={() => {}} />)

    await user.type(screen.getByLabelText('Username or email'), 'ada')
    await user.type(screen.getByLabelText('Password'), 'pw')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid credentials',
    )
  })

  it('switches to sign-up and sends every field', async () => {
    const user = userEvent.setup()
    const auth = makeAuth()
    render(<AuthModal auth={auth} onClose={() => {}} />)

    await user.click(screen.getByRole('tab', { name: 'Create account' }))
    await user.type(screen.getByLabelText('First name'), 'Ada')
    await user.type(screen.getByLabelText('Last name'), 'Lovelace')
    await user.type(screen.getByLabelText('Username'), 'ada')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'pw')
    await user.click(screen.getByRole('button', { name: /^create account$/i }))

    await waitFor(() =>
      expect(auth.signUp).toHaveBeenCalledWith({
        first_name: 'Ada',
        last_name: 'Lovelace',
        username: 'ada',
        email: 'ada@example.com',
        password: 'pw',
      }),
    )
  })
})
