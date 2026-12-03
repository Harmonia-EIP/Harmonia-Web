import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { LogOut, Settings, X } from 'lucide-react'
import PageFrame from '../../ui/PageFrame'
import Tip from '../../ui/Tip'
import { Avatar, NoticeBox } from '../../ui/forms'
import { syncServerPrefs } from '../../lib/preferences'
import * as api from '../../lib/api/account'
import { computeStats, dateFmt, shortFmt, timeAgo, toDate } from './utils'
import type { useAuth } from '../auth/useAuth'
import { href, routes, useHashLocation } from '../../lib/router'
import './AccountPage.css'

// Sections chargées à la demande (code de la partie communautaire)
const HistorySection = lazy(() => import('./HistorySection'))
const MyPresetsSection = lazy(
  () => import('../community/sections/MyPresetsSection'),
)
const SharedSection = lazy(() => import('../community/sections/SharedSection'))
const FriendsSection = lazy(
  () => import('../community/sections/FriendsSection'),
)

type Section = 'presets' | 'history' | 'shared' | 'friends'

/** Onglets sous le profil, dans l'ordre ; la galerie reste une page. */
const SECTIONS: { key: Section; label: string }[] = [
  { key: 'presets', label: 'My presets' },
  { key: 'history', label: 'History' },
  { key: 'shared', label: 'Shared with me' },
  { key: 'friends', label: 'Friends' },
]

type Auth = ReturnType<typeof useAuth>

type Props = {
  auth: Auth
  onNavigateHome: () => void
  onRequestSignIn: () => void
}

// ─── Page ───────────────────────────────────────────────────

export default function AccountPage({
  auth,
  onNavigateHome,
  onRequestSignIn,
}: Props) {
  const { session, setProfile, signOut } = auth
  const token = session?.token
  const { query } = useHashLocation()
  const section =
    SECTIONS.find((x) => x.key === query.get('section'))?.key ?? null

  const [account, setAccount] = useState<api.Account | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Chargement initial du compte complet (profil + historique)
  useEffect(() => {
    if (!token) return
    let cancelled = false
    api
      .getAccount(token)
      .then((acc) => {
        if (cancelled) return
        setAccount(acc)
        setLoadError(null)
        syncServerPrefs(acc)
        setProfile(api.toProfile(acc))
      })
      .catch((e) => {
        if (!cancelled) {
          setLoadError(
            e instanceof Error ? e.message : 'Could not load your account.',
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, setProfile])

  /** Recharge le compte après une modification (profil, historique…). */
  const refresh = useCallback(async () => {
    if (!token) return
    const acc = await api.getAccount(token)
    setAccount(acc)
    setProfile(api.toProfile(acc))
  }, [token, setProfile])

  const stats = useMemo(
    () => (account ? computeStats(account.history) : null),
    [account],
  )

  // ── Non connecté ──
  if (!session) {
    return (
      <PageFrame onBack={onNavigateHome}>
        <section className="ac-gate">
          <h1 className="hm-project-title">Your account</h1>
          <p className="hm-project-lead">
            Sign in to see your generations and your stats.
          </p>
          <button
            type="button"
            className="hm-modal-submit ac-gate-btn"
            onClick={onRequestSignIn}
          >
            Sign in
          </button>
        </section>
      </PageFrame>
    )
  }

  const { profile } = session
  const fullName = `${profile.first_name} ${profile.last_name}`.trim()
  const maxDay = Math.max(1, ...(stats?.days.map((d) => d.count) ?? [1]))

  return (
    <PageFrame onBack={onNavigateHome}>
      {/* ── PROFIL ─────────────────────────────── */}
      <header className={`ac-hero${section ? ' is-compact' : ''}`}>
        <div className="ac-hero-glow" aria-hidden="true" />
        <Avatar url={profile.avatar_url} name={profile.username} large />

        <div className="ac-hero-text">
          <h1 className="ac-name">{profile.username}</h1>
          {fullName && <p className="ac-fullname">{fullName}</p>}
          <p className="ac-email">{profile.email}</p>

          {account && (
            <div className="ac-hero-meta">
              <span>
                Member since {dateFmt.format(toDate(account.created_at))}
              </span>
            </div>
          )}
        </div>

        <div className="ac-hero-actions">
          <a className="ac-signout ac-settings-link" href="#/settings">
            <Settings size={14} strokeWidth={2} />
            Settings
          </a>
          <button
            type="button"
            className="ac-signout"
            onClick={() => {
              signOut()
              onNavigateHome()
            }}
          >
            <LogOut size={14} strokeWidth={2} />
            Sign out
          </button>
        </div>
      </header>

      <nav className="ac-sections" aria-label="My space">
        {SECTIONS.map(({ key, label }) => {
          const active = section === key
          return (
            <a
              key={key}
              className={`ac-section-tab${active ? ' is-active' : ''}`}
              // Re-cliquer l'onglet ouvert revient à la vue d'ensemble
              href={
                active ? routes.account : href('/account', { section: key })
              }
              aria-current={active ? 'page' : undefined}
            >
              {label}
            </a>
          )
        })}
        <a
          className="ac-section-tab ac-section-tab--page"
          href={routes.gallery}
        >
          Gallery
        </a>
        {section && (
          <a
            className="ac-section-close"
            href={routes.account}
            aria-label="Back to overview"
          >
            <X size={16} strokeWidth={2} />
          </a>
        )}
      </nav>

      {loadError && <NoticeBox notice={{ kind: 'error', text: loadError }} />}

      {/* ── VUE D'ENSEMBLE (repliée quand une section est ouverte) ── */}
      <div className="ac-overview" data-open={!section} inert={!!section}>
        <div className="ac-overview-inner">
          <section className="ac-stats" aria-label="Statistics">
            <div className="ac-stat">
              <span className="ac-stat-value">{stats ? stats.total : '–'}</span>
              <span className="ac-stat-label">Generations</span>
            </div>
            <div className="ac-stat">
              <span className="ac-stat-value">{stats ? stats.week : '–'}</span>
              <span className="ac-stat-label">Last 7 days</span>
            </div>
            <div className="ac-stat">
              <span className="ac-stat-value ac-stat-value--text">
                {stats?.lastUsed ? timeAgo(stats.lastUsed) : '–'}
              </span>
              <span className="ac-stat-label">Last used</span>
            </div>
            <div className="ac-stat">
              <span className="ac-stat-value ac-stat-value--text">
                {stats?.top ? stats.top.type : '–'}
              </span>
              <span className="ac-stat-label">
                {stats?.top ? `Top type · ${stats.top.count}` : 'Top type'}
              </span>
            </div>

            <div className="ac-activity">
              <div className="ac-activity-head">
                <h3>Activity</h3>
                <span>Generations per day, last 14 days</span>
              </div>
              <div className="ac-bars">
                {(stats?.days ?? []).map((d) => (
                  <Tip
                    kind="interface"
                    className="ac-bar-col"
                    key={d.key}
                    text={`${shortFmt.format(d.date)} · ${d.count} generation${d.count === 1 ? '' : 's'}`}
                  >
                    <span
                      className={`ac-bar${d.count === 0 ? ' is-empty' : ''}`}
                      style={{
                        height: `${d.count === 0 ? 4 : (d.count / maxDay) * 100}%`,
                      }}
                    />
                  </Tip>
                ))}
              </div>
              <div className="ac-bars-axis">
                <span>{stats ? shortFmt.format(stats.days[0].date) : ''}</span>
                <span>Today</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {section && token && (
        <div className="ac-section" key={section}>
          <Suspense fallback={<p className="ac-empty">Loading…</p>}>
            {section === 'presets' ? (
              <MyPresetsSection />
            ) : section === 'history' ? (
              <HistorySection
                account={account}
                token={token}
                onChanged={refresh}
              />
            ) : section === 'shared' ? (
              <SharedSection />
            ) : (
              <FriendsSection />
            )}
          </Suspense>
        </div>
      )}
    </PageFrame>
  )
}
