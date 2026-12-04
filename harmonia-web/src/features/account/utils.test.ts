import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryEntry } from '../../lib/api/account'
import {
  computeStats,
  formatValue,
  modelLabel,
  parseParams,
  prettyKey,
  timeAgo,
  toDate,
} from './utils'

const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 1,
  name: 'Warm pad',
  type: 'pad',
  parameters: {},
  created_at: '2026-11-30T10:00:00Z',
  last_used_at: null,
  ...over,
})

describe('toDate', () => {
  it('treats dates without a timezone as UTC', () => {
    expect(toDate('2026-01-02T03:04:05').toISOString()).toBe(
      '2026-01-02T03:04:05.000Z',
    )
  })

  it('keeps an explicit timezone', () => {
    expect(toDate('2026-01-02T03:04:05+02:00').toISOString()).toBe(
      '2026-01-02T01:04:05.000Z',
    )
  })

  it('falls back to the epoch for invalid input', () => {
    expect(toDate('not a date').getTime()).toBe(0)
  })
})

describe('timeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it.each([
    ['2026-11-30T11:59:30Z', 'just now'],
    ['2026-11-30T11:55:00Z', '5 minutes ago'],
    ['2026-11-30T09:00:00Z', '3 hours ago'],
    ['2026-11-29T12:00:00Z', 'yesterday'],
    ['2026-11-16T12:00:00Z', '2 weeks ago'],
  ])('%s → %s', (iso, expected) => {
    expect(timeAgo(new Date(iso))).toBe(expected)
  })
})

describe('computeStats', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('returns empty stats for an empty history', () => {
    const s = computeStats([])
    expect(s.total).toBe(0)
    expect(s.week).toBe(0)
    expect(s.lastUsed).toBeNull()
    expect(s.top).toBeNull()
    expect(s.days).toHaveLength(14)
  })

  it('counts totals, last 7 days, top type and last use', () => {
    const s = computeStats([
      entry({ id: 1, type: 'pad', created_at: '2026-11-30T08:00:00Z' }),
      entry({
        id: 2,
        type: 'pad',
        created_at: '2026-11-28T08:00:00Z',
        last_used_at: '2026-11-30T11:00:00Z',
      }),
      entry({ id: 3, type: 'bass', created_at: '2026-10-01T08:00:00Z' }),
    ])
    expect(s.total).toBe(3)
    expect(s.week).toBe(2)
    expect(s.top).toEqual({ type: 'pad', count: 2 })
    expect(s.lastUsed?.toISOString()).toBe('2026-11-30T11:00:00.000Z')
    expect(s.types.get('bass')).toBe(1)
    // L'entrée d'octobre est hors de la fenêtre de 14 jours
    expect(s.days.reduce((n, d) => n + d.count, 0)).toBe(2)
  })
})

describe('parseParams', () => {
  it('accepts an object', () => {
    expect(parseParams({ cutoff: 0.5 })).toEqual({ cutoff: 0.5 })
  })

  it('parses a JSON string', () => {
    expect(parseParams('{"cutoff":0.5}')).toEqual({ cutoff: 0.5 })
  })

  it.each([['not json'], ['[1,2]'], [null], [42], [[1, 2]]])(
    'returns {} for %j',
    (raw) => {
      expect(parseParams(raw)).toEqual({})
    },
  )
})

describe('formatValue', () => {
  it.each([
    [3, '3'],
    [0.12345, '0.12'],
    ['saw', 'saw'],
    [true, 'true'],
    [null, '—'],
    [undefined, '—'],
    [{ a: 1 }, '{"a":1}'],
  ])('%j → %s', (value, expected) => {
    expect(formatValue(value)).toBe(expected)
  })
})

describe('prettyKey', () => {
  it('replaces underscores and dashes with spaces', () => {
    expect(prettyKey('filter_cutoff-freq')).toBe('filter cutoff freq')
  })
})

describe('modelLabel', () => {
  it('prefers the model name, then the id', () => {
    expect(modelLabel(entry({ model_name: 'GPT', model_id: 'x' }))).toBe('GPT')
    expect(modelLabel(entry({ model_id: 'model-1' }))).toBe('model-1')
  })

  it('returns null when nothing is recorded', () => {
    expect(modelLabel(entry({ model_name: '  ' }))).toBeNull()
    expect(modelLabel(entry())).toBeNull()
  })
})
