import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../app/App'
import DownloadButtons from './DownloadButtons'
import FeedbackModal from './FeedbackModal'
import InstallGuideModal from './InstallGuideModal'
// Le canvas animé n'a pas de contexte 2D dans jsdom.
vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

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
