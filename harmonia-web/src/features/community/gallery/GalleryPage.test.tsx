import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, page, preset, renderAt } from '../../../test/community'
import { clearParametersCache } from './usePresetParameters'

vi.mock('../../../ui/WavesCanvas', () => ({ default: () => null }))

afterEach(() => {
  window.location.hash = ''
  clearParametersCache()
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

  it('shows each preset as a cassette whose wave is drawn from its parameters', async () => {
    const { parameters: _drop, ...summary } = preset({
      id: 7,
      name: 'Glass pad',
      tags: ['pad', 'warm'],
    })
    void _drop
    const calls = mockApi({
      'GET /presets/tags': [],
      'GET /presets/gallery': page([summary]),
      'GET /presets/7': preset({
        id: 7,
        name: 'Glass pad',
        parameters: { osc_1_waveform: 1, filter_cutoff: 0.2 },
      }),
    })
    renderAt('#/gallery', { token: null, me: null })

    const tape = await screen.findByRole('link', { name: 'Glass pad, by bob' })
    expect(tape).toHaveAttribute('href', '#/presets/7')
    // premier tag en tampon sur l'étiquette, auteur et note dessous
    expect(tape).toHaveTextContent('pad')
    expect(screen.getByText('bob')).toBeInTheDocument()

    // les paramètres sont lus sur la page publique du preset, puis l'onde
    // passe du trait en attente au tracé
    await waitFor(() =>
      expect(document.querySelector('.cs-wave.is-ready')).not.toBeNull(),
    )
    expect(calls.filter((c) => c.path === '/presets/7')).toHaveLength(1)
    const d = document.querySelector('.cs-wave path')!.getAttribute('d')!
    expect(d.split(' L').length).toBeGreaterThan(100)
  })
})
