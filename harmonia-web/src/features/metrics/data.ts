import report from './metrics.json'

/* Fichier écrit par Harmonia-AI (HARMONIA/scripts/metrics/export_metrics.py) :
   on le régénère, on ne le modifie pas à la main. */
export { report }

export const MODELS = ['v1', 'v2', 'v3', 'v4'] as const
export type ModelId = (typeof MODELS)[number]
export type RowId = 'random' | ModelId | 'real'
export type Sound = (typeof report.sounds)[number]

export const ROWS: { id: RowId; label: string }[] = [
  { id: 'random', label: 'Random settings' },
  { id: 'v1', label: 'V1' },
  { id: 'v2', label: 'V2' },
  { id: 'v3', label: 'V3' },
  { id: 'v4', label: 'V4' },
  { id: 'real', label: 'Real recordings' },
]

export const closeness = report.measures.real_classes

export const averageOf = (row: RowId): number =>
  row === 'real' ? closeness.recordings : closeness.models[row].mean

export const score = (x: number) => x.toFixed(2).replace('-', '−')
/** « n/a » quand il n'y a qu'un enregistrement réel : rien à quoi le comparer. */
export function scoreOf(sound: Sound, row: RowId): string {
  const value = sound[row]
  return value === null ? 'n/a' : score(value)
}
export const signed = (x: number) => (x > 0 ? '+' : '') + score(x)
export const count = (n: number) => n.toLocaleString('en-US')

export function duration(seconds: number): string {
  if (seconds < 0.1) return `${(seconds * 1000).toPrecision(1)} ms`
  return `${seconds.toFixed(1)} s`
}

export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
