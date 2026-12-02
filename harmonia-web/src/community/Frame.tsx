import type { ReactNode } from 'react'
import { ArrowLeft, User } from 'lucide-react'
import WavesCanvas from '../components/WavesCanvas'
import { routes } from '../router'
import NotificationBell from './NotificationBell'
import { useCommunity } from './session'
import '../components/ProjectPage.css' // cadre de page (hm-project-*, hm-section-*)
import '../components/AccountPage.css' // ac-chip, ac-danger, ac-params…

type NavKey = 'mine' | 'history' | 'shared' | 'friends' | 'gallery' | null

/** Même ordre que les sections de la page compte, puis la galerie. */
const LINKS: {
  key: Exclude<NavKey, null>
  label: string
  to: string
  auth: boolean
}[] = [
  { key: 'mine', label: 'My presets', to: routes.myPresets, auth: true },
  { key: 'history', label: 'History', to: routes.history, auth: true },
  { key: 'shared', label: 'Shared with me', to: routes.shared, auth: true },
  { key: 'friends', label: 'Friends', to: routes.friends, auth: true },
  { key: 'gallery', label: 'Gallery', to: routes.gallery, auth: false },
]

/** Cadre commun des pages communautaires : fond, navigation, pied de page. */
export default function Frame({
  active,
  children,
}: {
  active: NavKey
  children: ReactNode
}) {
  const { me, requestSignIn } = useCommunity()

  return (
    <div className="harmonia-root hm-project cm-page">
      <WavesCanvas />
      <div className="harmonia-grain" aria-hidden="true" />
      <div className="harmonia-vignette" aria-hidden="true" />

      <div className="hm-project-shell">
        <nav className="harmonia-nav hm-project-nav cm-nav" aria-label="Main">
          <a className="hm-back-btn" href={routes.home}>
            <ArrowLeft size={15} strokeWidth={2} />
            Home
          </a>

          <ul className="cm-nav-links">
            {LINKS.filter((l) => !l.auth || me).map((l) => (
              <li key={l.key}>
                <a
                  href={l.to}
                  className={`cm-nav-link${active === l.key ? ' is-active' : ''}`}
                  aria-current={active === l.key ? 'page' : undefined}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="cm-nav-right">
            <NotificationBell />
            {me ? (
              <a
                className="harmonia-guide-btn"
                href={routes.account}
                aria-label="My account"
              >
                {me.avatar_url ? (
                  <img className="am-nav-avatar" src={me.avatar_url} alt="" />
                ) : (
                  <User size={18} strokeWidth={2} />
                )}
              </a>
            ) : (
              <button
                type="button"
                className="am-chip-btn"
                onClick={requestSignIn}
              >
                Sign in
              </button>
            )}
          </div>
        </nav>

        <main className="cm-main">{children}</main>

        <footer className="hm-project-footer">
          <span>Harmonia — Epitech Innovation Project</span>
          <span className="harmonia-version-badge">V0.1 BETA</span>
        </footer>
      </div>
    </div>
  )
}

/** Bloc « connecte-toi » pour les pages réservées aux comptes. */
export function SignInGate({ what }: { what: string }) {
  const { requestSignIn } = useCommunity()
  return (
    <section className="ac-gate">
      <p className="hm-project-lead">Sign in to see {what}.</p>
      <button
        type="button"
        className="hm-modal-submit ac-gate-btn"
        onClick={requestSignIn}
      >
        Sign in
      </button>
    </section>
  )
}

export function PageHead({
  title,
  lead,
  children,
}: {
  title: string
  lead?: string
  children?: ReactNode
}) {
  return (
    <header className="cm-head">
      <div>
        <h1 className="hm-project-title cm-title">{title}</h1>
        {lead && <p className="hm-project-lead">{lead}</p>}
      </div>
      {children && <div className="cm-head-actions">{children}</div>}
    </header>
  )
}
