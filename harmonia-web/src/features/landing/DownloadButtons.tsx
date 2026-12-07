import { Apple, ArrowUpRight, Piano } from 'lucide-react'
import { DOWNLOADS } from './downloads'

function WindowsLogoIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="9" height="9" fill="currentColor" />
      <rect x="13" y="2" width="9" height="9" fill="currentColor" />
      <rect x="2" y="13" width="9" height="9" fill="currentColor" />
      <rect x="13" y="13" width="9" height="9" fill="currentColor" />
    </svg>
  )
}

/**
 * Boutons de téléchargement (à placer dans un conteneur flex ou grid) : un
 * installateur par système, qui pose le plugin VST3 et l'app standalone dans la
 * même version, et les instruments enregistrés, communs aux deux systèmes.
 */
export default function DownloadButtons() {
  return (
    <>
      <a href={DOWNLOADS.windows} className="harmonia-btn" download>
        <span className="harmonia-btn-glow" aria-hidden="true" />
        <WindowsLogoIcon size={16} />
        <span>Download for Windows</span>
        <ArrowUpRight
          size={16}
          strokeWidth={2}
          className="harmonia-btn-arrow"
        />
      </a>

      <a href={DOWNLOADS.macos} className="harmonia-btn" download>
        <span className="harmonia-btn-glow" aria-hidden="true" />
        <Apple size={16} strokeWidth={2} />
        <span>Download for macOS</span>
        <ArrowUpRight
          size={16}
          strokeWidth={2}
          className="harmonia-btn-arrow"
        />
      </a>

      <a
        href={DOWNLOADS.instruments}
        className="harmonia-btn-ghost harmonia-btn-instruments"
        download="Harmonia Samples.zip"
      >
        <Piano size={16} strokeWidth={2} />
        <span>Download the real instruments (2.9 GB)</span>
      </a>
    </>
  )
}
