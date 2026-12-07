/**
 * Fichiers publiés par le CI de Harmonia-App dans /var/www/harmonia-downloads
 * (build-deploy.yml) : source unique pour la landing, la page projet et le guide.
 */
export const DOWNLOADS = {
  /** Installateurs : plugin VST3, app standalone et bibliothèque de sons. */
  windows: '/downloads/HarmoniaSetup.exe',
  macos: '/downloads/HarmoniaSetup.pkg',
  /** Guide d'installation en texte, anglais et français. */
  readme: '/downloads/HarmoniaReadme.txt',
} as const
