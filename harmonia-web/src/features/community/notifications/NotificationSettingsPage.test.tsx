import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError, mockApi, renderAt } from '../../../test/community'

vi.mock('../../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
  vi.unstubAllGlobals()
})

const prefs = {
  comment: true,
  reply: true,
  proposal: true,
  rating: false,
  share: true,
  friend_request: true,
  friend_accepted: true,
}

const background = {
  'GET /notifications/unread-count': { unread_count: 0 },
}

describe('Notification settings', () => {
  it('shows one switch per type and saves only the one toggled', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      ...background,
      'GET /notifications/preferences': prefs,
      'PUT /notifications/preferences': (body: unknown) => ({
        ...prefs,
        ...(body as object),
      }),
    })
    renderAt('#/notifications/settings')

    const rating = await screen.findByRole('switch', {
      name: 'Ratings on my presets',
    })
    expect(rating).not.toBeChecked()
    expect(screen.getAllByRole('switch')).toHaveLength(7)

    await user.click(rating)
    await waitFor(() => expect(rating).toBeChecked())
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([
      expect.objectContaining({ body: { rating: true } }),
    ])
  })

  it('keeps the old value and shows a toast when saving fails', async () => {
    const user = userEvent.setup()
    mockApi({
      ...background,
      'GET /notifications/preferences': prefs,
      'PUT /notifications/preferences': () => {
        throw new HttpError(500, { error_code: 'INTERNAL', detail: 'boom' })
      },
    })
    const session = renderAt('#/notifications/settings')
    const comments = await screen.findByRole('switch', {
      name: 'Comments on my presets',
    })
    await user.click(comments)
    await waitFor(() =>
      expect(session.toast).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'error' }),
      ),
    )
    expect(comments).toBeChecked()
  })

  it('asks a visitor to sign in', async () => {
    mockApi(background)
    renderAt('#/notifications/settings', { token: null, me: null })
    expect(
      await screen.findByText(/your notification settings/),
    ).toBeInTheDocument()
  })
})
