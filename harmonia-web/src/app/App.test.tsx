import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

// Le canvas animé n'a pas de contexte 2D dans jsdom.
vi.mock('../ui/WavesCanvas', () => ({ default: () => null }))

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

  it('shows feedback and email only on the home and project pages', async () => {
    const go = (hash: string) => {
      window.location.hash = hash
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    render(<App />)
    expect(
      screen.getByRole('button', { name: /give feedback/i }),
    ).toBeInTheDocument()

    go('#/project')
    await screen.findByRole('button', { name: /back to home/i })
    expect(
      screen.getByRole('button', { name: /copy contact email/i }),
    ).toBeInTheDocument()

    for (const hash of ['#/account', '#/settings', '#/gallery']) {
      go(hash)
      await waitFor(() =>
        expect(
          screen.queryByRole('button', { name: /give feedback/i }),
        ).toBeNull(),
      )
      expect(
        screen.queryByRole('button', { name: /copy contact email/i }),
      ).toBeNull()
    }
    go('')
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
