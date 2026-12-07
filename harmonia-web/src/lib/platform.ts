/** Systèmes pour lesquels Harmonia est publié. */
export type Os = 'windows' | 'macos'

/** Système du visiteur : sert à présélectionner le guide (Windows par défaut). */
export function detectOs(): Os {
  const platform = navigator.platform || navigator.userAgent
  return /mac/i.test(platform) ? 'macos' : 'windows'
}
