/**
 * Onde et couleur d'une cassette de la galerie, calculées à partir des
 * paramètres du preset (valeurs normalisées 0..1, comme dans le plugin).
 *
 * Ce n'est pas le vrai son : c'est un portrait. On en garde ce qui se voit
 * (forme des oscillateurs, mélange, filtre, saturation, enveloppe de volume,
 * trémolo, FM du moteur DX7) pour que deux presets différents aient deux
 * ondes différentes, et qu'un même preset ait toujours la même.
 */

type Params = Record<string, number>

const TAU = Math.PI * 2
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))

/** Valeur normalisée d'un paramètre, `fallback` si absente ou invalide. */
function read(p: Params, key: string, fallback: number): number {
  const v = p[key]
  return typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : fallback
}

/** Choix (menu) : index parmi `count` options. */
const choice = (v: number, count: number) =>
  Math.round(clamp(v, 0, 1) * (count - 1))

/** Une période d'oscillateur : sine, triangle, saw, pulse. */
function shape(kind: number, phase: number, pulseWidth: number): number {
  const f = phase - Math.floor(phase)
  switch (kind) {
    case 1:
      return 1 - 4 * Math.abs(f - 0.5)
    case 2:
      return 2 * f - 1
    case 3:
      return f < pulseWidth ? 1 : -1
    default:
      return Math.sin(TAU * f)
  }
}

/** Bruit déterministe (même preset, même dessin). */
function noise(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

/** Enveloppe de volume sur la largeur : attaque, decay, sustain, release. */
function envelope(x: number, p: Params): number {
  const attack = 0.02 + read(p, 'amp_attack', 0.1) * 0.45
  const decay = 0.05 + read(p, 'amp_decay', 0.3) * 0.3
  const sustain = 0.15 + 0.85 * read(p, 'amp_sustain', 0.7)
  const release = 0.05 + read(p, 'amp_release', 0.3) * 0.2
  const noteOff = 0.75
  if (x < attack) return x / attack
  if (x < attack + decay) return 1 - ((1 - sustain) * (x - attack)) / decay
  if (x < noteOff) return sustain
  return sustain * Math.max(0, 1 - (x - noteOff) / release)
}

/** Échantillons de l'onde, entre -1 et 1, sur `n` points. */
export function waveSamples(p: Params, n = 180): number[] {
  const dx7 = read(p, 'engine', 0) > 0.5

  // Hauteur : plus aigu = plus de périodes visibles
  const semis1 = (read(p, 'osc_1_coarse', 0.5) - 0.5) * 48
  const cycles = clamp(4 * 2 ** (semis1 / 24), 2, 9)

  const wave1 = choice(read(p, 'osc_1_waveform', 0.67), 4)
  const wave2 = choice(read(p, 'osc_2_waveform', 0.67), 4)
  const pulseWidth = 0.1 + 0.8 * read(p, 'pulse_width', 0.5)
  const semis2 = (read(p, 'osc_2_coarse', 0.5) - 0.5) * 48
  const ratio2 = clamp(2 ** ((semis2 - semis1) / 12), 0.25, 4)
  const detune = 1 + read(p, 'osc_2_detune', 0) * 0.03
  const mix = read(p, 'osc_mix', 0.5)
  const fm = read(p, 'fm_amount', 0)
  const ring = read(p, 'ring_mod', 0)
  const noiseLevel = read(p, 'noise_level', 0)

  const algo = choice(read(p, 'dx7_algorithm', 0), 32)
  const fmRatio = 1 + (algo % 4)
  const fmIndex = 1 + read(p, 'dx7_feedback', 0.3) * 4

  // Filtre à variables d'état : passe-bas, passe-haut ou passe-bande
  const cutoff = read(p, 'filter_cutoff', 0.7)
  const f = 0.04 + cutoff * cutoff * 0.9
  const q = Math.max(0.1, 1 - read(p, 'filter_resonance', 0.2) * 0.9)
  const filterType = choice(read(p, 'filter_type', 0), 3)

  const drive = 1 + read(p, 'distortion_mix', 0) * 6
  const tremolo = read(p, 'lfo_to_amp', 0)
  const lfoCycles = 1 + read(p, 'lfo_rate', 0.2) * 6

  const raw: number[] = []
  let low = 0
  let band = 0
  // Deux passages : le premier amorce le filtre, on garde le second
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1)
      const phase = x * cycles
      let s: number
      if (dx7) {
        s = Math.sin(TAU * phase + fmIndex * Math.sin(TAU * phase * fmRatio))
      } else {
        const o1 = shape(wave1, phase, pulseWidth)
        const phase2 =
          phase * ratio2 * detune + fm * 0.5 * Math.sin(TAU * phase)
        const o2 = shape(wave2, phase2, pulseWidth)
        s = (1 - mix) * o1 + mix * o2
        s = s * (1 - ring) + o1 * o2 * ring
        s += noise(i) * noiseLevel * 0.8
      }
      low += f * band
      const high = s - low - q * band
      band += f * high
      const filtered = filterType === 1 ? high : filterType === 2 ? band : low
      if (pass === 1) raw.push(Math.tanh(filtered * drive))
    }
  }

  // Remise à l'échelle (le filtre change beaucoup le niveau), puis enveloppe
  const peak = Math.max(1e-6, ...raw.map(Math.abs))
  return raw.map((s, i) => {
    const x = i / (n - 1)
    const lfo = 1 - tremolo * 0.5 * (0.5 + 0.5 * Math.sin(TAU * x * lfoCycles))
    return clamp((s / peak) * envelope(x, p) * lfo, -1, 1)
  })
}

/** Tracé SVG (`d`) de l'onde dans une boîte `width` × `height`. */
export function wavePath(p: Params, width = 200, height = 60, n = 180): string {
  const mid = height / 2
  const amp = height / 2 - 3
  return waveSamples(p, n)
    .map((s, i) => {
      const x = ((i / (n - 1)) * width).toFixed(1)
      const y = (mid - s * amp).toFixed(1)
      return `${i === 0 ? 'M' : 'L'}${x} ${y}`
    })
    .join(' ')
}

/** Teinte (0–359) propre à un preset : même nom, même couleur. */
export function presetHue(name: string, id: number): number {
  let h = 2166136261
  for (const ch of `${name}#${id}`) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h) % 360
}
