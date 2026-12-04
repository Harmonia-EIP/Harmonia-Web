import type { ParameterChange } from './api'

/**
 * Fichier preset au format du plugin (bouton « Save preset », hel.json) :
 *
 *   { "metadata": { name, generated_by, charter_version?, engine },
 *     "parameters": { id: valeur normalisée 0..1 } }
 *
 * Le plugin relit ce fichier avec « Load preset ».
 */

/** Version de la charte du plugin (HarmoniaCharter::version). */
export const CHARTER_VERSION = '3.0.0'

/** Les 20 paramètres des presets v1/v2 (HarmoniaCharter::v2Ids). */
const V2_IDS = new Set([
  'osc_1_waveform',
  'osc_2_waveform',
  'osc_mix',
  'osc_2_detune',
  'noise_level',
  'filter_cutoff',
  'filter_resonance',
  'filter_type',
  'amp_attack',
  'amp_decay',
  'amp_sustain',
  'amp_release',
  'filter_env_amount',
  'filter_env_decay',
  'lfo_rate',
  'lfo_to_pitch',
  'lfo_to_cutoff',
  'velocity_to_filter',
  'distortion_mix',
  'reverb_mix',
])

export type PresetFile = {
  metadata: {
    name: string
    generated_by: string
    charter_version?: string
    engine: 'analog' | 'dx7'
  }
  parameters: Record<string, number>
}

/**
 * Document du preset. `charter_version` n'est écrit que si le preset a un
 * paramètre apparu en v3 : un ancien preset (20 paramètres v2) reste lu comme
 * un v2 et converti par le plugin, comme quand il le charge depuis le backend.
 */
export function presetFile(
  name: string,
  parameters: Record<string, number>,
  author: string,
): PresetFile {
  const v3 = Object.keys(parameters).some((id) => !V2_IDS.has(id))
  return {
    metadata: {
      name,
      generated_by: author,
      ...(v3 && { charter_version: CHARTER_VERSION }),
      engine: (parameters.engine ?? 0) > 0.5 ? 'dx7' : 'analog',
    },
    parameters,
  }
}

/** Nom de fichier sûr : « Bass/dark? » → « Bassdark.json ». */
export function presetFileName(name: string) {
  const base = name
    .replace(/[\\/:*?"<>|]+/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f]+/g, '')
    .trim()
    .replace(/\.+$/, '')
  return `${base || 'harmonia_preset'}.json`
}

/** Télécharge le preset en .json (indentation 4, comme le plugin). */
export function downloadPreset(
  name: string,
  parameters: Record<string, number>,
  author: string,
) {
  const text = JSON.stringify(presetFile(name, parameters, author), null, 4)
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = presetFileName(name)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

// ─── Lecture (proposer une version depuis un fichier) ────────

/** Limites du backend (schemas/preset.py). */
const MAX_PARAMETERS = 512
const PARAMETER_NAME_MAX = 100
const MAX_FILE_BYTES = 256 * 1024

export type ReadPreset = {
  name: string | null
  parameters: Record<string, number>
}

/**
 * Lit un fichier preset : format du plugin ({ metadata, parameters }) ou simple
 * objet { paramètre: valeur }. Lève une Error au message lisible sinon.
 */
export function readPresetFile(text: string): ReadPreset {
  if (text.length > MAX_FILE_BYTES) throw new Error('This file is too large.')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('This file is not a Harmonia preset.')
  }
  const doc = data as { metadata?: { name?: unknown }; parameters?: unknown }
  const raw = 'parameters' in doc ? doc.parameters : data
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('This file has no parameters.')
  }
  const parameters: Record<string, number> = {}
  for (const [id, value] of Object.entries(raw)) {
    if (id === 'metadata') continue
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Parameter “${id}” is not a number.`)
    }
    if (!id || id.length > PARAMETER_NAME_MAX) {
      throw new Error('This file has an invalid parameter name.')
    }
    parameters[id] = value
  }
  const count = Object.keys(parameters).length
  if (count === 0) throw new Error('This file has no parameters.')
  if (count > MAX_PARAMETERS) {
    throw new Error(`Too many parameters (max ${MAX_PARAMETERS}).`)
  }
  const name =
    typeof doc.metadata?.name === 'string' && doc.metadata.name.trim()
      ? doc.metadata.name.trim()
      : null
  return { name, parameters }
}

/** Paramètres changés, ajoutés ou retirés, triés (même calcul que le backend). */
export function diffParameters(
  before: Record<string, number>,
  after: Record<string, number>,
): ParameterChange[] {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return names
    .sort()
    .map((name) => ({
      name,
      old: before[name] ?? null,
      new: after[name] ?? null,
    }))
    .filter(
      (c) => c.old === null || c.new === null || Math.abs(c.old - c.new) > 1e-9,
    )
}
