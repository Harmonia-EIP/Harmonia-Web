import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectOs } from './platform'

afterEach(() => vi.unstubAllGlobals())

describe('detectOs', () => {
  it.each([
    ['MacIntel', 'macos'],
    ['Win32', 'windows'],
    ['Linux x86_64', 'windows'],
    ['iPhone', 'windows'],
  ])('%s -> %s', (platform, os) => {
    vi.stubGlobal('navigator', { platform, userAgent: 'like Mac OS X' })
    expect(detectOs()).toBe(os)
  })
})
