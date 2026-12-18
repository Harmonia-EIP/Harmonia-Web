import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../app/App'
import DownloadButtons from './DownloadButtons'
import FeedbackModal from './FeedbackModal'
import InstallGuideModal from './InstallGuideModal'
import ProjectPage from './ProjectPage'
// Le canvas animé n'a pas de contexte 2D dans jsdom.
vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

// Suit la dernière release publiée de l'app, sans toucher au site
const LATEST =
  'https://github.com/Harmonia-EIP/Harmonia-App/releases/latest/download'

describe('DownloadButtons', () => {
  it('links to one installer per system, sound library included', () => {
    render(<DownloadButtons />)
    expect(
      screen.getByRole('link', { name: /download for windows/i }),
    ).toHaveAttribute('href', `${LATEST}/HarmoniaSetup.exe`)
    expect(
      screen.getByRole('link', { name: /download for macos/i }),
    ).toHaveAttribute('href', `${LATEST}/HarmoniaSetup.pkg`)
    // Un seul téléchargement par système : les sons sont dans l'installateur
    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(screen.getByText(/sound library/i)).toBeInTheDocument()
  })
})

describe('ProjectPage', () => {
  it('opens the metrics page of this site', () => {
    render(<ProjectPage onNavigateHome={() => {}} onOpenFeedback={() => {}} />)
    expect(
      screen.getByRole('link', { name: 'Open the metrics page' }),
    ).toHaveAttribute('href', '/metrics')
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

    await user.click(screen.getByRole('tab', { name: 'macOS' }))
    // Licence du piano : auteur cité là où on le télécharge
    expect(
      screen.getByText(/Alexander Holm \(CC BY 3\.0\)/),
    ).toBeInTheDocument()
    for (let i = 0; i < 2; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }))
    }
    expect(
      screen.getByRole('button', { name: 'Go to step 3' }),
    ).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: /text file/i })).toHaveAttribute(
      'href',
      `${LATEST}/HarmoniaReadme.txt`,
    )
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('Landing', () => {
  it('flips the plugin picture to show the user guide, then opens the full guide', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    render(<App />)

    // plus de bouton « User guide » dans la barre : il est au dos de l'image
    expect(screen.queryByRole('button', { name: 'User guide' })).toBeNull()
    const guide = screen.getByLabelText('User guide', { selector: 'section' })
    expect(guide).toHaveAttribute('aria-hidden', 'true')

    await user.click(
      screen.getByRole('button', { name: 'Show the user guide' }),
    )
    expect(guide).toHaveAttribute('aria-hidden', 'false')
    // jsdom n'est pas un Mac : le guide s'ouvre sur Windows
    expect(within(guide).getByText('Run the installer')).toBeInTheDocument()

    await user.click(within(guide).getByRole('button', { name: 'macOS' }))
    expect(within(guide).getByText('Allow it once')).toBeInTheDocument()

    // le guide complet s'ouvre sur la version choisie
    await user.click(within(guide).getByRole('button', { name: /full guide/i }))
    const modal = await screen.findByRole('dialog')
    expect(within(modal).getByText('Open the installer')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await user.click(
      within(guide).getByRole('button', { name: 'Back to the plugin picture' }),
    )
    expect(guide).toHaveAttribute('aria-hidden', 'true')
  })
})
