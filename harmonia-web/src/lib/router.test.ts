import { describe, expect, it } from 'vitest'
import { href, parseHash, routes } from './router'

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
