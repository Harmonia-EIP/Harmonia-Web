import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, page, renderAt } from '../../../test/community'

vi.mock('../../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
})

describe('Gallery', () => {
  it('loads tags from the API, filters and shows the empty message', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /presets/tags': [{ slug: 'bass', label: 'Bass' }],
      'GET /presets/gallery': page([]),
    })
    renderAt('#/gallery', { token: null, me: null })
    expect(await screen.findByText('No presets found.')).toBeInTheDocument()

    await user.click(await screen.findByText('Bass'))
    await waitFor(() =>
      expect(window.location.hash).toBe('#/gallery?tags=bass'),
    )
    const gallery = calls.filter((c) => c.path === '/presets/gallery')
    expect(gallery[0].url.searchParams.get('sort')).toBe('recent')
  })
})
