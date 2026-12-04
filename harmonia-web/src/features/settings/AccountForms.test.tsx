import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../../lib/api/account'
import { EmailForm, PasswordForm, ProfileForm } from './AccountForms'

const profile: Profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: 'https://cdn.example.com/ada.png',
}
const session = { token: 'tok', profile }

type Call = { method: string; path: string; body: unknown }

/** Faux backend : `fail` = chemin qui répond 400 avec ce code d'erreur. */
function stubFetch(fail: Record<string, string> = {}, reply: unknown = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const path = new URL(input).pathname
      const method = init.method ?? 'GET'
      const body =
        typeof init.body === 'string' ? JSON.parse(init.body) : init.body
      calls.push({ method, path, body })
      const code = fail[`${method} ${path}`]
      if (code) {
        return new Response(
          JSON.stringify({ error_code: code, detail: code }),
          {
            status: 400,
          },
        )
      }
      return new Response(JSON.stringify(reply), { status: 200 })
    }),
  )
  return calls
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ProfileForm', () => {
  it('is disabled until something changes, then sends only the changes', async () => {
    const user = userEvent.setup()
    const calls = stubFetch()
    const onChanged = vi.fn(async () => {})
    render(<ProfileForm session={session} onChanged={onChanged} />)

    const submit = screen.getByRole('button', { name: 'Update profile' })
    expect(submit).toBeDisabled()

    const username = screen.getByLabelText('Username')
    await user.clear(username)
    await user.type(username, '  countess ')
    await user.click(submit)

    expect(await screen.findByText('Profile updated.')).toBeInTheDocument()
    expect(calls).toEqual([
      {
        method: 'PATCH',
        path: '/profile/me',
        body: { username: 'countess' },
      },
    ])
    expect(onChanged).toHaveBeenCalledOnce()
    expect(username).toHaveValue('countess')
  })

  it('rejects a wrong image type or a file over 2 MB, before any upload', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const calls = stubFetch()
    const { container } = render(
      <ProfileForm session={session} onChanged={async () => {}} />,
    )
    const input = container.querySelector('input[type=file]')!

    await user.upload(
      input as HTMLInputElement,
      new File(['x'], 'a.pdf', { type: 'application/pdf' }),
    )
    expect(
      screen.getByText('Use a PNG, JPEG, GIF or WebP image.'),
    ).toBeInTheDocument()

    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', {
      type: 'image/png',
    })
    await user.upload(input as HTMLInputElement, big)
    expect(
      screen.getByText('Image is too large (max 2 MB).'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Update profile' }),
    ).toBeDisabled()
    expect(calls).toEqual([])
  })

  it('uploads a picked photo only when the form is submitted', async () => {
    const user = userEvent.setup()
    const calls = stubFetch()
    const { container } = render(
      <ProfileForm session={session} onChanged={async () => {}} />,
    )
    const photo = new File(['png'], 'me.png', { type: 'image/png' })
    await user.upload(
      container.querySelector('input[type=file]') as HTMLInputElement,
      photo,
    )
    expect(calls).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Update profile' }))
    expect(await screen.findByText('Profile updated.')).toBeInTheDocument()
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/profile/me/avatar',
    })
    expect((calls[0].body as FormData).get('file')).toBe(photo)
  })

  it('removes the photo, or keeps it if I change my mind', async () => {
    const user = userEvent.setup()
    const calls = stubFetch()
    render(<ProfileForm session={session} onChanged={async () => {}} />)

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Keep current photo' }))
    expect(
      screen.getByRole('button', { name: 'Update profile' }),
    ).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Update profile' }))
    await screen.findByText('Profile updated.')
    expect(calls).toEqual([
      { method: 'DELETE', path: '/profile/me/avatar', body: undefined },
    ])
  })

  it('resyncs with the server even when the update fails', async () => {
    const user = userEvent.setup()
    stubFetch({ 'PATCH /profile/me': 'USERNAME_TAKEN' })
    const onChanged = vi.fn(async () => {})
    render(<ProfileForm session={session} onChanged={onChanged} />)
    await user.type(screen.getByLabelText('First name'), 'x')
    await user.click(screen.getByRole('button', { name: 'Update profile' }))
    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce())
    expect(screen.queryByText('Profile updated.')).toBeNull()
  })
})

describe('EmailForm', () => {
  it('shows the current email and sends the new one with the password', async () => {
    const user = userEvent.setup()
    const calls = stubFetch()
    const onChanged = vi.fn(async () => {})
    render(<EmailForm session={session} onChanged={onChanged} />)

    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    await user.type(screen.getByLabelText('New email'), ' ada@new.io ')
    await user.type(screen.getByLabelText('Current password'), 'secret')
    await user.click(screen.getByRole('button', { name: 'Update email' }))

    expect(await screen.findByText('Email updated.')).toBeInTheDocument()
    expect(calls).toEqual([
      {
        method: 'PUT',
        path: '/profile/me/email',
        body: { current_password: 'secret', new_email: 'ada@new.io' },
      },
    ])
    expect(onChanged).toHaveBeenCalledOnce()
    expect(screen.getByLabelText('New email')).toHaveValue('')
  })
})

describe('PasswordForm', () => {
  const fill = async (
    user: ReturnType<typeof userEvent.setup>,
    next: string,
    confirm: string,
  ) => {
    await user.type(screen.getByLabelText('Current password'), 'old')
    await user.type(screen.getByLabelText('New password'), next)
    await user.type(screen.getByLabelText('Confirm new password'), confirm)
    await user.click(screen.getByRole('button', { name: 'Update password' }))
  }

  it('refuses two different new passwords without calling the API', async () => {
    const user = userEvent.setup()
    const calls = stubFetch()
    render(<PasswordForm session={session} onTokenChange={vi.fn()} />)
    await fill(user, 'abcdefgh1', 'abcdefgh2')
    expect(
      await screen.findByText('The new passwords do not match.'),
    ).toBeInTheDocument()
    expect(calls).toEqual([])
  })

  it('keeps the session alive with the new token returned by the API', async () => {
    const user = userEvent.setup()
    const calls = stubFetch({}, { token: 'fresh' })
    const onTokenChange = vi.fn()
    render(<PasswordForm session={session} onTokenChange={onTokenChange} />)
    await fill(user, 'abcdefgh1', 'abcdefgh1')
    expect(await screen.findByText('Password updated.')).toBeInTheDocument()
    expect(calls[0]).toEqual({
      method: 'PUT',
      path: '/profile/me/password',
      body: { current_password: 'old', new_password: 'abcdefgh1' },
    })
    expect(onTokenChange).toHaveBeenCalledWith('fresh')
    expect(screen.getByLabelText('New password')).toHaveValue('')
  })
})
