/** Vrai chemin (pas un #hash) : l'hébergement renvoie index.html pour toute adresse. */
export function isMetricsPath(pathname: string): boolean {
  return /^\/metrics\/?$/.test(pathname)
}
