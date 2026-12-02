import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import WavesCanvas from './WavesCanvas'
import './ProjectPage.css' // cadre de page (hm-project-*, hm-section-*)
import './AccountPage.css'

/** Cadre des pages compte et réglages : fond animé, retour, pied de page. */
export default function PageFrame({
  onBack,
  backLabel = 'Back to home',
  children,
}: {
  onBack: () => void
  backLabel?: string
  children: ReactNode
}) {
  return (
    <div className="harmonia-root hm-project ac-page">
      <WavesCanvas />
      <div className="harmonia-grain" aria-hidden="true" />
      <div className="harmonia-vignette" aria-hidden="true" />

      <div className="hm-project-shell">
        <nav className="harmonia-nav hm-project-nav">
          <button type="button" className="hm-back-btn" onClick={onBack}>
            <ArrowLeft size={15} strokeWidth={2} />
            {backLabel}
          </button>
          <div className="harmonia-brand">
            <span className="harmonia-brand-dot" aria-hidden="true" />
            <span>Harmonia / Audio</span>
          </div>
        </nav>

        {children}

        <footer className="hm-project-footer">
          <span>Harmonia — Epitech Innovation Project</span>
          <span className="harmonia-version-badge">V0.1 BETA</span>
        </footer>
      </div>
    </div>
  )
}
