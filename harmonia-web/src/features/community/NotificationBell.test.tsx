import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NotificationBell from './NotificationBell'
import { CommunityContext } from './session'
import { me, mockApi, page } from '../../test/community'

vi.mock('../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
})

describe('NotificationBell', () => {
  it('shows the unread badge and marks a notification as read on click', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /notifications/unread-count': { unread_count: 2 },
      'GET /notifications': {
        ...page([
          {
            id: 4,
            type: 'proposal',
            actor: null,
            preset: { id: 10, name: 'Warm pad' },
            comment_id: 3,
            is_read: false,
            created_at: '2026-12-01T10:00:00Z',
          },
        ]),
        unread_count: 2,
      },
      'POST /notifications/4/read': {},
    })
    render(
      <CommunityContext.Provider
        value={{
          token: 'tok',
          me,
          isModerator: false,
          requestSignIn: vi.fn(),
          toast: vi.fn(),
        }}
      >
        <NotificationBell />
      </CommunityContext.Provider>,
    )

    const bell = await screen.findByRole('button', {
      name: 'Notifications, 2 unread',
    })
    await user.click(bell)
    await user.click(
      await screen.findByRole('menuitem', {
        name: /Someone proposed a version of Warm pad/,
      }),
    )
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/notifications/4/read')).toBe(true),
    )
    expect(window.location.hash).toBe('#/presets/10?tab=versions')
  })
})
