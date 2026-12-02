import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import AuthModal from './AuthModal'
import DownloadButtons from './DownloadButtons'
import FeedbackModal from './FeedbackModal'
import InstallGuideModal from './InstallguideModal'
import type { useAuth } from './useAuth'

type Auth = ReturnType<typeof useAuth>

// Le canvas animé n'a pas de contexte 2D dans jsdom.
vi.mock('./WavesCanvas', () => ({ default: () => null }))

describe('DownloadButtons', () => {
  it('links to the published archives', () => {
    render(<DownloadButtons />)
    expect(
      screen.getByRole('link', { name: /download the plugin/i }),
    ).toHaveAttribute('href', '/downloads/Harmonia.vst3.zip')
    expect(
      screen.getByRole('link', { name: /download standalone/i }),
    ).toHaveAttribute('href', '/downloads/Harmonia.exe.zip')
  })
})

describe('FeedbackModal', () => {
  it('sends the feedback to Web3Forms and thanks the user', async () => {
    const user = userEvent.setup()
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ success: true })))
    vi.stubGlobal('fetch', fetch)

    render(<FeedbackModal onClose={() => {}} />)
    const send = screen.getByRole('button', { name: /send feedback/i })
    expect(send).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Bug' }))
    await user.type(screen.getByLabelText('Message'), 'Crash on load')
    await user.click(send)

    expect(await screen.findByText('Thank you!')).toBeInTheDocument()
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.web3forms.com/submit')
    expect(JSON.parse(init.body)).toMatchObject({
      category: 'Bug',
      message: 'Crash on load',
      email: '(not provided)',
    })
    expect(JSON.parse(init.body)).not.toHaveProperty('replyto')
  })

  it('shows the error returned by the service', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ success: false, message: 'Bad key' })),
        ),
    )

    render(<FeedbackModal onClose={() => {}} />)
    await user.type(screen.getByLabelText('Message'), 'Hi')
    await user.click(screen.getByRole('button', { name: /send feedback/i }))

    expect(await screen.findByText('Bad key')).toBeInTheDocument()
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<FeedbackModal onClose={onClose} />)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('Feedback sent several times in a row', () => {
  it('sends each new message with its own subject', async () => {
    const user = userEvent.setup()
    const bodies: Record<string, string>[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(JSON.parse(init.body as string))
        return new Response(JSON.stringify({ success: true }))
      }),
    )

    render(<App />)
    for (const msg of ['first', 'second', 'third']) {
      await user.click(screen.getByRole('button', { name: /give feedback/i }))
      await user.type(screen.getByLabelText('Message'), msg)
      await user.click(screen.getByRole('button', { name: /send feedback/i }))
      await screen.findByText('Thank you!')
      await user.keyboard('{Escape}')
    }

    // Chaque envoi contient son propre message, pas le précédent
    expect(bodies.map((b) => b.message)).toEqual(['first', 'second', 'third'])
    // Sujets distincts : Gmail ne regroupe pas les feedbacks dans un même fil
    expect(new Set(bodies.map((b) => b.subject)).size).toBe(3)
    expect(bodies[1].subject).toContain('"second"')
  })

  it('sets reply-to only when an email is given', async () => {
    const user = userEvent.setup()
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ success: true })))
    vi.stubGlobal('fetch', fetch)

    render(<FeedbackModal onClose={() => {}} />)
    await user.type(screen.getByLabelText('Message'), 'Hello')
    await user.type(screen.getByLabelText(/email/i), ' ada@example.com ')
    await user.click(screen.getByRole('button', { name: /send feedback/i }))
    await screen.findByText('Thank you!')

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      email: 'ada@example.com',
      replyto: 'ada@example.com',
    })
  })
})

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

describe('App', () => {
  it('copies the contact email and confirms', async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue()

    render(<App />)
    await user.click(
      screen.getByRole('button', { name: /copy contact email/i }),
    )

    expect(writeText).toHaveBeenCalledWith('harmoniaeip@gmail.com')
    expect(
      await screen.findByText('Email copied to clipboard'),
    ).toBeInTheDocument()
  })

  it('does not claim success when the clipboard is blocked', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied'),
    )

    render(<App />)
    await user.click(
      screen.getByRole('button', { name: /copy contact email/i }),
    )

    expect(screen.queryByText('Copied!')).not.toBeInTheDocument()
  })

  it('navigates to the project page through the hash', async () => {
    render(<App />)
    window.location.hash = '#/project'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(
      await screen.findByRole('button', { name: /back to home/i }),
    ).toBeInTheDocument()
    window.location.hash = ''
  })
})

describe('InstallGuideModal', () => {
  it('walks through the steps and closes on the last one', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    // Absent de jsdom (le carrousel mesure la largeur des cartes)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    render(<InstallGuideModal open onClose={onClose} />)

    expect(
      screen.getByRole('dialog', { name: 'Install Harmonia' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()

    await user.click(screen.getByRole('tab', { name: 'Standalone' }))
    for (let i = 0; i < 2; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }))
    }
    expect(
      screen.getByRole('button', { name: 'Go to step 3' }),
    ).toHaveAttribute('aria-current', 'true')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})
