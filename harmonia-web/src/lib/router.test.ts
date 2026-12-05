import { describe, expect, it, vi } from 'vitest'
import { goBack, href, parseHash, routes, startHistory } from './router'

describe('router', () => {
  it('parses segments and query', () => {
    const loc = parseHash('#/presets/12?tab=comments&comment=4')
    expect(loc.segments).toEqual(['presets', '12'])
    expect(loc.query.get('tab')).toBe('comments')
    expect(loc.query.get('comment')).toBe('4')
  })

  it('builds links without empty values', () => {
    expect(href('/gallery', { q: '', page: 2 })).toBe('#/gallery?page=2')
    expect(routes.preset(3, 'info')).toBe('#/presets/3')
  })
})

describe('goBack', () => {
  const settle = () =>
    new Promise((r) => window.addEventListener('hashchange', r, { once: true }))
  const go = async (hash: string) => {
    const changed = settle()
    window.location.hash = hash
    await changed
  }
  /** Appelle goBack en notant de combien de pages il recule. */
  const backSteps = (fallback: string | (() => void)) => {
    const spy = vi.spyOn(window.history, 'go').mockImplementation(() => {})
    goBack(fallback)
    const steps = spy.mock.calls.at(-1)?.[0]
    spy.mockRestore()
    return steps
  }

  it('returns to the previous page, skipping filter and tab changes', async () => {
    startHistory()
    const fallback = vi.fn()
    // aucune page avant : action de repli
    expect(backSteps(fallback)).toBeUndefined()
    expect(fallback).toHaveBeenCalledOnce()

    await go('#/gallery')
    await go('#/gallery?q=pad')
    await go('#/presets/3')
    expect(backSteps('#/')).toBe(-1) // la galerie, filtre gardé

    // deux filtres de plus dans la galerie : ils ne comptent pas,
    // on revient à la page du preset
    await go('#/gallery?q=lead')
    await go('#/gallery?q=lead&sort=popular')
    expect(backSteps('#/')).toBe(-2)
  })
})
