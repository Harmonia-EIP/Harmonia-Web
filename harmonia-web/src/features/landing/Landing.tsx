import { useState } from 'react'
import { BookOpen, User } from 'lucide-react'
import PresetDiskIcon from '../../ui/PresetDiskIcon'
import WavesCanvas from '../../ui/WavesCanvas'
import DownloadButtons from './DownloadButtons'
import InstallGuideModal from './InstallGuideModal'
import PluginCard from './PluginCard'
import type { Tab } from './guideContent'
import type { Profile } from '../../lib/api/account'
import './Landing.css'

type Props = {
  onNavigateProject: () => void
  /** Profil connecté (null si déconnecté) : sert au bouton compte de la nav. */
  profile: Profile | null
  /** Connecté : ouvre la page compte. Déconnecté : ouvre la modale de connexion. */
  onAccountClick: () => void
  // Plus utilisé : le bouton "User guide" ouvre maintenant la modal.
  // Gardé optionnel pour ne pas casser App.tsx.
  onNavigateGuide?: () => void
}

export default function Landing({
  onNavigateProject,
  profile,
  onAccountClick,
}: Props) {
  // Guide complet ouvert depuis le dos de l'image (null : fermé)
  const [guideTab, setGuideTab] = useState<Tab | null>(null)

  const accountLabel = profile ? profile.username : 'Sign in'
  const accountIcon = profile?.avatar_url ? (
    <img className="am-nav-avatar" src={profile.avatar_url} alt="" />
  ) : (
    <User size={18} strokeWidth={2} />
  )

  return (
    <div
      className="harmonia-root harmonia-landing"
      style={{ overflow: 'visible' }}
    >
      <WavesCanvas />

      <div className="harmonia-grain" aria-hidden="true" />
      <div className="harmonia-vignette" aria-hidden="true" />

      <div className="harmonia-shell">
        <nav className="harmonia-nav">
          <div className="harmonia-nav-left">
            <div className="harmonia-brand">
              <span className="harmonia-brand-dot" aria-hidden="true" />
              <span>Harmonia / Audio</span>
            </div>

            <span className="harmonia-nav-sep" aria-hidden="true" />

            <span className="harmonia-nav-tagline">
              AI Synth Preset Generator
            </span>
          </div>

          <div className="harmonia-nav-meta harmonia-nav-meta--desktop">
            <a
              className="harmonia-nav-discover hm-nav-gallery"
              href="#/gallery"
            >
              <PresetDiskIcon size={14} strokeWidth={2} />
              <span className="harmonia-expand-label">
                <span>Gallery</span>
              </span>
            </a>

            <button
              type="button"
              className="harmonia-nav-discover hm-nav-project"
              onClick={onNavigateProject}
            >
              <BookOpen size={14} strokeWidth={2} />
              <span className="harmonia-expand-label">
                <span>Discover the project</span>
              </span>
            </button>

            <button
              type="button"
              className="harmonia-guide-btn hm-nav-account"
              onClick={onAccountClick}
              aria-label={profile ? 'My account' : 'Sign in'}
            >
              {accountIcon}
              <span className="harmonia-expand-label">
                <span>{accountLabel}</span>
              </span>
            </button>
          </div>
        </nav>

        {/* Logo affiché dès le chargement, centré */}
        <section className="harmonia-logo-section">
          <img
            src="/harmonia-logo.png"
            alt="Harmonia"
            className="harmonia-logo"
          />
        </section>

        <section className="harmonia-hero">
          <h1 className="harmonia-title">Harmonia.</h1>

          <p className="harmonia-description">
            Harmonia is an AI system that generates synthesizer presets from
            simple text descriptions, turning human intent into sound. Describe
            a sound, pick one of several AI models, and get a playable preset
            across 48 synth parameters, then refine it, save it and share it
            with the community. The project is still evolving: models, quality
            and consistency keep improving with every release.
          </p>

          <div className="harmonia-stats">
            <div className="harmonia-stat">
              <span className="harmonia-stat-value">48</span>
              <span className="harmonia-stat-label">Parameters</span>
            </div>
            <div className="harmonia-stat-divider" />
            <div className="harmonia-stat">
              <span className="harmonia-stat-value">VST3</span>
              <span className="harmonia-stat-label">+ Standalone</span>
            </div>
          </div>

          <div className="harmonia-cta-row harmonia-cta-row--triple">
            <DownloadButtons />
          </div>

          <div className="harmonia-mobile-actions">
            <a
              className="harmonia-guide-btn"
              href="#/gallery"
              aria-label="Gallery"
            >
              <PresetDiskIcon size={18} strokeWidth={2} />
              <span className="harmonia-expand-label">Gallery</span>
            </a>

            <button
              type="button"
              className="harmonia-nav-discover harmonia-nav-discover--mobile"
              onClick={onNavigateProject}
            >
              <BookOpen size={16} strokeWidth={2} />
              <span>Discover the project</span>
            </button>

            <button
              type="button"
              className="harmonia-guide-btn"
              onClick={onAccountClick}
              aria-label={profile ? 'My account' : 'Sign in'}
            >
              {accountIcon}
              <span className="harmonia-expand-label">{accountLabel}</span>
            </button>
          </div>

          <div className="harmonia-warning">
            <span className="harmonia-warning-icon">⚠</span>
            V2.1 Beta · Still evolving — models and results keep improving{' '}
            <a className="harmonia-warning-link" href="/metrics">
              See the metrics
            </a>
          </div>
        </section>

        {/* Image du plugin : se retourne sur le guide d'installation */}
        <PluginCard onOpenGuide={setGuideTab} />

        {/* Espace en bas pour pouvoir scroller plus haut : ajuste la hauteur */}
        <div style={{ height: 70, flexShrink: 0 }} aria-hidden="true" />
      </div>

      <InstallGuideModal
        key={guideTab ?? 'closed'}
        open={guideTab !== null}
        defaultTab={guideTab ?? undefined}
        onClose={() => setGuideTab(null)}
      />
    </div>
  )
}
