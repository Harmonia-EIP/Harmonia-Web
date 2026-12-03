import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHARTER_VERSION,
  diffParameters,
  downloadPreset,
  presetFile,
  presetFileName,
  readPresetFile,
} from './presetFile'

describe('preset file (plugin format)', () => {
  it('writes the metadata and normalized parameters like the plugin', () => {
    expect(
      presetFile('FM bell', { engine: 1, dx7_op1_output_level: 0.8 }, 'ada'),
    ).toEqual({
      metadata: {
        name: 'FM bell',
        generated_by: 'ada',
        charter_version: CHARTER_VERSION,
        engine: 'dx7',
      },
      parameters: { engine: 1, dx7_op1_output_level: 0.8 },
    })
  })

  it('leaves an old v2 preset without charter version, so the plugin converts it', () => {
    const file = presetFile('Old pad', { filter_cutoff: 0.4 }, 'ada')
    expect(file.metadata).toEqual({
      name: 'Old pad',
      generated_by: 'ada',
      engine: 'analog',
    })
  })

  it('makes a safe file name', () => {
    expect(presetFileName('Bass/dark?')).toBe('Bassdark.json')
    expect(presetFileName('  ...  ')).toBe('harmonia_preset.json')
  })
})

describe('downloadPreset', () => {
  afterEach(() => vi.restoreAllMocks())

  it('downloads a .json file indented like the plugin', async () => {
    let blob: Blob | undefined
    URL.createObjectURL = vi.fn((b: Blob) => {
      blob = b
      return 'blob:x'
    })
    URL.revokeObjectURL = vi.fn()
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('Warm pad.json')
        expect(this.href).toBe('blob:x')
      })

    downloadPreset('Warm pad', { osc_mix: 0.5, unison_voices: 0.2 }, 'ada')

    expect(click).toHaveBeenCalledOnce()
    expect(blob?.type).toBe('application/json')
    const text = await blob!.text()
    expect(text).toContain('\n    "metadata": {')
    expect(JSON.parse(text).parameters).toEqual({
      osc_mix: 0.5,
      unison_voices: 0.2,
    })
  })
})

describe('reading a preset file (to propose a version)', () => {
  it('reads the plugin format, with its name', () => {
    const text = JSON.stringify(
      presetFile('Dark bass', { filter_cutoff: 0.2, reverb_mix: 0.1 }, 'ada'),
      null,
      4,
    )
    expect(readPresetFile(text)).toEqual({
      name: 'Dark bass',
      parameters: { filter_cutoff: 0.2, reverb_mix: 0.1 },
    })
  })

  it('also accepts a bare object of parameters', () => {
    expect(readPresetFile('{"osc_mix": 0.5}')).toEqual({
      name: null,
      parameters: { osc_mix: 0.5 },
    })
  })

  it.each([
    ['not json', 'This file is not valid JSON.'],
    ['[1, 2]', 'This file is not a Harmonia preset.'],
    ['{"parameters": {}}', 'This file has no parameters.'],
    ['{"parameters": null}', 'This file has no parameters.'],
    [
      '{"parameters": {"cutoff": "high"}}',
      'Parameter “cutoff” is not a number.',
    ],
  ])('refuses %s', (text, message) => {
    expect(() => readPresetFile(text)).toThrow(message)
  })

  it('lists changed, added and removed parameters, sorted', () => {
    expect(
      diffParameters(
        { b: 0.5, a: 0.1, gone: 1 },
        { a: 0.1, b: 0.7, extra: 0.3 },
      ),
    ).toEqual([
      { name: 'b', old: 0.5, new: 0.7 },
      { name: 'extra', old: null, new: 0.3 },
      { name: 'gone', old: 1, new: null },
    ])
  })
})
