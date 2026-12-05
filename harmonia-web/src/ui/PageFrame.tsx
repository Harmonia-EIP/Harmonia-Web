import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import WavesCanvas from './WavesCanvas'
import { goBack } from '../lib/router'

/**
 * Cadre des pages compte et réglages : fond animé, retour, pied de page.
 * « Back » ramène à la page d'avant ; `onBack` sert quand il n'y en a pas
 * (lien ouvert directement).
 */
export default function PageFrame({
  onBack,
  children,
}: {
  onBack: () => void
  children: ReactNode
}) {
  return (
    <div className="harmonia-root hm-project ac-page">
      <WavesCanvas />
      <div className="harmonia-grain" aria-hidden="true" />
      <div className="harmonia-vignette" aria-hidden="true" />

      <div className="hm-project-shell">
        <nav className="harmonia-nav hm-project-nav">
          <BackButton fallback={onBack} />
          <div className="harmonia-brand">
            <span className="harmonia-brand-dot" aria-hidden="true" />
            <span>Harmonia / Audio</span>
          </div>
        </nav>

        {children}

        <footer className="hm-project-footer">
          <span>Harmonia — Epitech Innovation Project</span>
          <span className="harmonia-version-badge">V2.1 BETA</span>
        </footer>
      </div>
    </div>
  )
}

/**
 * Retour à la page précédente du site. Sans page précédente (lien ouvert
 * directement), `fallback` : une adresse ou une fonction.
 */
export function BackButton({ fallback }: { fallback: string | (() => void) }) {
  return (
    <button
      type="button"
      className="hm-back-btn"
      onClick={() => goBack(fallback)}
    >
      <ArrowLeft size={15} strokeWidth={2} />
      Back
    </button>
  )
}
