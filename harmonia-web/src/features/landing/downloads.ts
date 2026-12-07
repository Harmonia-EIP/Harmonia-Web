/**
 * Dernière version publiée de Harmonia-App : son CI (build-deploy.yml) met les
 * installateurs dans une release GitHub, pas sur le VPS. « latest » suit toute seule
 * la dernière version, sans toucher au site.
 */
const LATEST =
  'https://github.com/Harmonia-EIP/Harmonia-App/releases/latest/download'

/** Source unique pour la landing, la page projet et le guide. */
export const DOWNLOADS = {
  /** Installateurs : plugin VST3, app standalone et bibliothèque de sons. */
  windows: `${LATEST}/HarmoniaSetup.exe`,
  macos: `${LATEST}/HarmoniaSetup.pkg`,
  /** Guide d'installation en texte, anglais et français. */
  readme: `${LATEST}/HarmoniaReadme.txt`,
} as const
