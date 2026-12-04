import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import Landing from '../features/landing/Landing'
import ProjectPage from '../features/landing/ProjectPage'
import AccountPage from '../features/account/AccountPage'
import SettingsPage from '../features/settings/SettingsPage'
import AuthModal from '../features/auth/AuthModal'
import FeedbackModal from '../features/landing/FeedbackModal'
import { setSessionErrorHandler } from '../lib/api/client'
import { useAuth } from '../features/auth/useAuth'
import { applyInterface, showsTip, usePrefs } from '../lib/preferences'
import {
  CommunityContext,
  type CommunitySession,
  type Toast,
} from '../features/community/session'
import { useHashLocation } from '../lib/router'

// Partie communautaire chargée à la demande (bundle séparé)
const CommunityRoutes = lazy(
  () => import('../features/community/CommunityRoutes'),
)

const CONTACT_EMAIL = 'harmoniaeip@gmail.com'
const COMMUNITY_ROOTS = new Set([
  'gallery',
  'presets',
  // Anciennes pages, redirigées vers les sections de la page compte
  'shared',
  'library',
  'friends',
  'history',
  'notifications',
])

export default function App() {
  const { segments } = useHashLocation()
  const root = segments[0] ?? ''
  const path = segments.join('/')
  // Feedback et e-mail : accueil (et toute adresse inconnue, qui l'affiche)
  // et page projet seulement
  const showContact =
    !COMMUNITY_ROOTS.has(root) && root !== 'settings' && root !== 'account'

  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)

  // Session partagée par toutes les pages (landing, projet, compte, communauté)
  const auth = useAuth()
  const { signOut } = auth

  // Couleur et info-bulles choisies dans les réglages (avant affichage)
  const prefs = usePrefs()
  const signedIn = Boolean(auth.session)
  useLayoutEffect(() => {
    applyInterface(prefs, signedIn)
  }, [prefs, signedIn])

  // Nouvelle page : on remonte en haut (pas quand seul le ?query change)
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])

  // Message court en bas d'écran, effacé au bout de 4 s
  const toastTimer = useRef<number | undefined>(undefined)
  const showToast = useCallback((t: Toast) => {
    setToast(t)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4000)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  // Session refusée par l'API (token expiré, compte désactivé…) : déconnexion
  useEffect(() => {
    setSessionErrorHandler((error) => {
      signOut()
      if (error.code === 'ACCOUNT_DISABLED') {
        showToast({ kind: 'error', text: 'Your account has been disabled.' })
      } else {
        showToast({
          kind: 'error',
          text: 'Your session has ended. Please sign in again.',
        })
        setAuthOpen(true)
      }
    })
    return () => setSessionErrorHandler(null)
  }, [signOut, showToast])

  const goProject = () => {
    window.location.hash = '#/project'
  }
  const goHome = () => {
    window.location.hash = '#/'
  }
  const goAccount = useCallback(() => {
    window.location.hash = '#/account'
  }, [])

  const isCommunity = COMMUNITY_ROOTS.has(root)

  // Callbacks stables : AuthModal / FeedbackModal les mettent en dépendance
  // de leurs effets (Échap, blocage du scroll).
  const closeAuth = useCallback(() => setAuthOpen(false), [])
  const closeFeedback = useCallback(() => setFeedbackOpen(false), [])
  const openAuth = useCallback(() => setAuthOpen(true), [])
  const onAuthSuccess = useCallback(() => {
    setAuthOpen(false)
    // Sur une page communautaire, le compte ou les réglages : on reste là
    if (!isCommunity && root !== 'settings' && root !== 'account') goAccount()
  }, [goAccount, isCommunity, root])

  // Connecté : page compte. Déconnecté : modale de connexion.
  const onAccountClick = () => {
    if (auth.profile) goAccount()
    else setAuthOpen(true)
  }

  const community = useMemo<CommunitySession>(
    () => ({
      token: auth.session?.token ?? null,
      me: auth.profile,
      isModerator: auth.isModerator,
      requestSignIn: openAuth,
      toast: showToast,
    }),
    [auth.session?.token, auth.profile, auth.isModerator, openAuth, showToast],
  )

  // Timer du message "Copied!" : annulé si on recopie ou si App se démonte.
  const copiedTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
    } catch {
      return // presse-papier indisponible : on n'affiche pas "Copied!"
    }
    setCopied(true)
    window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <CommunityContext.Provider value={community}>
      {isCommunity ? (
        <Suspense fallback={<div className="harmonia-root" aria-busy="true" />}>
          <CommunityRoutes segments={segments} />
        </Suspense>
      ) : root === 'project' ? (
        <ProjectPage
          onNavigateHome={goHome}
          onOpenFeedback={() => setFeedbackOpen(true)}
        />
      ) : root === 'settings' ? (
        <SettingsPage
          auth={auth}
          onNavigateAccount={goAccount}
          onRequestSignIn={openAuth}
        />
      ) : root === 'account' ? (
        <AccountPage
          auth={auth}
          onNavigateHome={goHome}
          onRequestSignIn={openAuth}
        />
      ) : (
        <Landing
          onNavigateProject={goProject}
          profile={auth.profile}
          onAccountClick={onAccountClick}
        />
      )}

      {/* Feedback et e-mail : seulement sur l'accueil et la page projet */}
      {showContact && (
        <div className="harmonia-fixed-actions">
          <button
            type="button"
            className="harmonia-action-btn harmonia-feedback-btn"
            onClick={() => setFeedbackOpen(true)}
          >
            <span className="harmonia-action-icon">✦</span>
            Give Feedback
          </button>

          <button
            type="button"
            className="harmonia-action-btn harmonia-contact-btn harmonia-contact-hover"
            onClick={handleCopy}
            aria-label={`Copy contact email ${CONTACT_EMAIL}`}
          >
            <span className="harmonia-action-icon" aria-hidden="true">
              ✉
            </span>

            <span className="harmonia-contact-text">
              {copied ? 'Copied!' : CONTACT_EMAIL}
            </span>
            <span className="harmonia-contact-short" aria-hidden="true">
              {copied ? 'Copied!' : 'Copy email'}
            </span>

            {showsTip(prefs.tooltips, 'interface') && (
              <span className="harmonia-contact-tooltip" aria-hidden="true">
                {copied ? 'Copied!' : 'Click to copy'}
              </span>
            )}
          </button>
          <span className="sr-only" role="status">
            {copied ? 'Email copied to clipboard' : ''}
          </span>
        </div>
      )}

      <div className="hm-toast-region" role="status" aria-live="polite">
        {toast && (
          <div className={`hm-toast hm-toast--${toast.kind}`}>{toast.text}</div>
        )}
      </div>

      {feedbackOpen && <FeedbackModal onClose={closeFeedback} />}

      {authOpen && (
        <AuthModal auth={auth} onClose={closeAuth} onSuccess={onAuthSuccess} />
      )}
    </CommunityContext.Provider>
  )
}
