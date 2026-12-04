import { ArrowUpRight, Download } from 'lucide-react'

/** Liens de téléchargement : source unique pour la landing et la page projet. */
const DOWNLOADS = {
  plugin: '/downloads/Harmonia.vst3.zip',
  standalone: '/downloads/Harmonia.exe.zip',
} as const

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

/** Boutons "Download the plugin" + "Download standalone" (à placer dans un conteneur flex). */
export default function DownloadButtons() {
  return (
    <>
      <a href={DOWNLOADS.plugin} className="harmonia-btn" download>
        <span className="harmonia-btn-glow" aria-hidden="true" />
        <Download size={16} strokeWidth={2} />
        <span>Download the plugin</span>
        <ArrowUpRight
          size={16}
          strokeWidth={2}
          className="harmonia-btn-arrow"
        />
      </a>

      <a
        href={DOWNLOADS.standalone}
        className="harmonia-btn harmonia-btn--standalone"
        download
      >
        <span className="harmonia-btn-glow" aria-hidden="true" />
        <WindowsLogoIcon size={16} />
        <span>Download standalone</span>
        <ArrowUpRight
          size={16}
          strokeWidth={2}
          className="harmonia-btn-arrow"
        />
      </a>
    </>
  )
}
