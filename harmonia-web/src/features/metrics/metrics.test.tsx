import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MetricsPage from './MetricsPage'
import { duration, report, score } from './data'
import { isMetricsPath } from './path'
import { swarm } from './swarm'

const json = (body: unknown) => new Response(JSON.stringify(body))

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes('api.github.com')
          ? json({
              tag_name: 'v2.1.3',
              published_at: '2026-12-07T14:40:08Z',
              html_url: 'https://github.com/release',
            })
          : json({ status: 'ok' }),
      ),
    ),
  )
})

describe('metrics page address', () => {
  it('answers on /metrics only', () => {
    expect(isMetricsPath('/metrics')).toBe(true)
    expect(isMetricsPath('/metrics/')).toBe(true)
    expect(isMetricsPath('/')).toBe(false)
    expect(isMetricsPath('/metrics/v4')).toBe(false)
  })
})

describe('metrics.json', () => {
  it('holds one score per model for every sound, whose average is the published one', () => {
    const { sounds, measures } = report
    expect(sounds).toHaveLength(measures.real_classes.models.v4.n)
    for (const id of ['random', 'v1', 'v2', 'v3', 'v4'] as const) {
      const mean = sounds.reduce((sum, s) => sum + s[id], 0) / sounds.length
      expect(mean).toBeCloseTo(measures.real_classes.models[id].mean, 2)
    }
  })

  it('counts every text of the listening rounds', () => {
    for (const r of report.listening) {
      expect(r.wins + r.ties + r.losses).toBe(r.prompts)
    }
  })
})

describe('swarm', () => {
  it('never lets two dots overlap', () => {
    const xs = [10, 10, 10, 11, 14, 14, 30]
    const ys = swarm(xs, 3)
    for (let i = 0; i < xs.length; i++)
      for (let j = 0; j < i; j++)
        expect(Math.hypot(xs[i] - xs[j], ys[i] - ys[j])).toBeGreaterThanOrEqual(
          6 - 1e-6,
        )
  })
})

describe('MetricsPage', () => {
  it('shows the scores of the four models', () => {
    render(<MetricsPage />)
    const row = screen.getByRole('row', {
      name: /closeness to real recordings/i,
    })
    const cells = within(row).getAllByRole('cell')
    expect(cells).toHaveLength(4)
    expect(cells[3]).toHaveTextContent(
      score(report.measures.real_classes.models.v4.mean),
    )
  })

  it('follows the chosen sound', async () => {
    const user = userEvent.setup()
    render(<MetricsPage />)
    await user.selectOptions(
      screen.getByLabelText(/follow one sound/i),
      'thunder',
    )
    expect(
      screen.getByText('thunder', { selector: 'strong' }),
    ).toBeInTheDocument()
  })

  it('reads the API time and the latest version', async () => {
    render(<MetricsPage />)
    expect(await screen.findByText(/^\d+ ms$/)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: '2.1.3' })).toHaveAttribute(
      'href',
      'https://github.com/release',
    )
  })

  it('says when the API does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    render(<MetricsPage />)
    expect(await screen.findByText('No answer')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See GitHub' })).toBeInTheDocument()
  })

  it('plays one clip at a time', async () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue(undefined)
    const pause = vi
      .spyOn(HTMLMediaElement.prototype, 'pause')
      .mockImplementation(() => {})
    const user = userEvent.setup()
    render(<MetricsPage />)
    await user.click(
      screen.getByRole('button', { name: 'Play Soft Piano, V1' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Play Soft Piano, V4' }),
    )
    expect(play).toHaveBeenCalledTimes(2)
    expect(pause).toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: /^stop/i })).toHaveLength(1)
  })
})

describe('duration', () => {
  it('uses the unit that fits', () => {
    expect(duration(0.0006)).toBe('0.6 ms')
    expect(duration(0.003)).toBe('3 ms')
    expect(duration(3.476)).toBe('3.5 s')
  })
})
