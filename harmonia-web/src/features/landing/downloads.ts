/**
 * Fichiers publiés par le CI de Harmonia-App dans /var/www/harmonia-downloads
 * (build-deploy.yml) : source unique pour la landing, la page projet et le guide.
 */
export const DOWNLOADS = {
  /** Installateurs : plugin VST3 + app standalone, même version. */
  windows: '/downloads/HarmoniaSetup.exe',
  macos: '/downloads/HarmoniaSetup.pkg',
  /** Instruments enregistrés, communs aux deux systèmes (SAMPLES dans build-deploy.yml). */
  instruments: '/downloads/HarmoniaSamples-1.0.0.zip',
  /** Guide d'installation en texte, anglais et français. */
  readme: '/downloads/HarmoniaReadme.txt',
} as const
