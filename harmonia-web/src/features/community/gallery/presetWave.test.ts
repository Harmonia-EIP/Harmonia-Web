import { describe, expect, it } from 'vitest'
import { presetHue, waveSamples, wavePath } from './presetWave'

const bass = {
  osc_1_waveform: 1, // pulse
  osc_1_coarse: 0.25, // plus grave
  filter_cutoff: 0.2,
  amp_attack: 0,
  amp_sustain: 1,
}
const pad = {
  osc_1_waveform: 0, // sine
  amp_attack: 0.9, // montée lente
  reverb_mix: 0.8,
}

describe('presetWave', () => {
  it('always gives the same wave for the same preset, between -1 and 1', () => {
    const a = waveSamples(bass)
    expect(waveSamples(bass)).toEqual(a)
    expect(a).toHaveLength(180)
    expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(1)
    expect(a.every(Number.isFinite)).toBe(true)
  })

  it('draws different waves for different sounds', () => {
    expect(wavePath(bass)).not.toBe(wavePath(pad))
    // moteur DX7 (FM) : autre forme que l'analogique
    expect(wavePath({ ...pad, engine: 1 })).not.toBe(wavePath(pad))
  })

  it('follows the volume envelope: a slow attack starts quiet', () => {
    const slow = waveSamples(pad)
    const fast = waveSamples({ ...pad, amp_attack: 0 })
    const start = (s: number[]) => Math.max(...s.slice(0, 15).map(Math.abs))
    expect(start(slow)).toBeLessThan(start(fast))
  })

  it('copes with missing or broken values', () => {
    const d = wavePath({ filter_cutoff: Number.NaN, osc_mix: 7 })
    expect(d.startsWith('M0.0 ')).toBe(true)
    expect(d).not.toContain('NaN')
    expect(wavePath({})).not.toContain('NaN')
  })

  it('gives each preset its own stable colour', () => {
    expect(presetHue('Glass pad', 7)).toBe(presetHue('Glass pad', 7))
    expect(presetHue('Glass pad', 7)).not.toBe(presetHue('Glass pad', 8))
    expect(presetHue('x', 1)).toBeGreaterThanOrEqual(0)
    expect(presetHue('x', 1)).toBeLessThan(360)
  })
})
