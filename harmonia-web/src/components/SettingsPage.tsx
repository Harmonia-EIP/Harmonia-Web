import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bell,
  ChevronRight,
  KeyRound,
  Mail,
  MessageSquareText,
  Palette,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import PageFrame from './PageFrame'
import Tip from './Tip'
import { NoticeBox } from './accountUi'
import { EmailForm, PasswordForm, ProfileForm } from './AccountForms'
import * as api from './accountApi'
import type { Notice } from './useAction'
import type { useAuth } from './useAuth'
import {
  DEFAULT_PALETTE,
  SITE_ACCENT,
  setPrefs,
  syncPalette,
  usePrefs,
  type TooltipLevel,
} from './preferences'
import { href, navigate, useHashLocation } from '../router'
import './SettingsPage.css'

type Auth = ReturnType<typeof useAuth>
type Session = NonNullable<Auth['session']>

type Tab = 'profile' | 'email' | 'password' | 'appearance' | 'tooltips'

const TABS: {
  key: Tab
  label: string
  hint: string
  title: string
  desc: string
  icon: LucideIcon
}[] = [
  {
    key: 'profile',
    label: 'Profile',
    hint: 'Photo, name, username',
    title: 'Your profile',
    desc: 'How you appear on Harmonia. Changes are saved when you press Update.',
    icon: UserRound,
  },
  {
    key: 'email',
    label: 'Email',
    hint: 'Where we reach you',
    title: 'Email address',
    desc: 'Use it to sign in. We ask for your password to confirm the change.',
    icon: Mail,
  },
  {
    key: 'password',
    label: 'Password',
    hint: 'Keep your account safe',
    title: 'Password',
    desc: 'Pick something long and unique. You stay signed in on this device.',
    icon: KeyRound,
  },
  {
    key: 'appearance',
    label: 'Interface colour',
    hint: 'Same palette as the plugin',
    title: 'Interface colour',
    desc: 'Your 3 colours are shared with the Harmonia plugin: a change here also applies there.',
    icon: Palette,
  },
  {
    key: 'tooltips',
    label: 'Tooltips',
    hint: 'Help shown on hover',
    title: 'Tooltips',
    desc: 'Choose which help bubbles appear when you hover or focus an element. Saved on this device.',
    icon: MessageSquareText,
  },
]

const isTab = (v: string | null): v is Tab => TABS.some((t) => t.key === v)

type Props = {
  auth: Auth
  onNavigateAccount: () => void
  onRequestSignIn: () => void
}

export default function SettingsPage({
  auth,
  onNavigateAccount,
  onRequestSignIn,
}: Props) {
  const { session, setProfile, setToken } = auth
  const { query } = useHashLocation()
  const requested = query.get('tab')
  const tab: Tab = isTab(requested) ? requested : 'profile'
  const setTab = (key: Tab) =>
    navigate(href('/settings', { tab: key === 'profile' ? undefined : key }))

  const token = session?.token

  /** Recharge le profil après une modification. */
  const refresh = useCallback(async () => {
    if (!token) return
    const account = await api.getAccount(token)
    syncPalette(account.palette, account.last_color_id)
    setProfile(api.toProfile(account))
  }, [token, setProfile])

  if (!session) {
    return (
      <PageFrame onBack={onNavigateAccount} backLabel="Back to account">
        <section className="ac-gate">
          <h1 className="hm-project-title">Settings</h1>
          <p className="hm-project-lead">
            Sign in to change your profile, your password and how the site
            looks.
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

  return (
    <PageFrame onBack={onNavigateAccount} backLabel="Back to account">
      <header className="st-head">
        <h1 className="hm-project-title">Settings</h1>
        <p className="hm-project-lead">
          Your account, and how Harmonia looks and helps you.
        </p>
      </header>

      <div className="ac-settings">
        <div className="st-nav">
          <div
            className="ac-snav"
            role="tablist"
            aria-label="Settings"
            aria-orientation="vertical"
            onKeyDown={(e) => {
              if (
                !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(
                  e.key,
                )
              )
                return
              e.preventDefault()
              const i = TABS.findIndex((t) => t.key === tab)
              const step =
                e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1
              const next = TABS[(i + step + TABS.length) % TABS.length]
              setTab(next.key)
              document.getElementById(`st-tab-${next.key}`)?.focus()
            }}
          >
            {TABS.map(({ key, label, hint, icon: Icon }) => (
              <button
                key={key}
                id={`st-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={tab === key}
                aria-controls={`st-panel-${key}`}
                tabIndex={tab === key ? 0 : -1}
                className="ac-snav-item"
                onClick={() => setTab(key)}
              >
                <span className="ac-snav-icon">
                  <Icon size={17} strokeWidth={1.9} />
                </span>
                <span className="ac-snav-text">
                  <span className="ac-snav-label">{label}</span>
                  <span className="ac-snav-hint">{hint}</span>
                </span>
              </button>
            ))}
          </div>

          <a
            className="ac-snav-item st-nav-link"
            href="#/notifications/settings"
          >
            <span className="ac-snav-icon">
              <Bell size={17} strokeWidth={1.9} />
            </span>
            <span className="ac-snav-text">
              <span className="ac-snav-label">Notifications</span>
              <span className="ac-snav-hint">What you get notified about</span>
            </span>
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>

        <div className="ac-panels">
          {TABS.filter((t) => t.key === tab).map(
            ({ key, title, desc, icon: Icon }) => (
              <div
                key={key}
                id={`st-panel-${key}`}
                role="tabpanel"
                aria-labelledby={`st-tab-${key}`}
                className="ac-panel"
              >
                <header className="ac-panel-head">
                  <span className="ac-panel-icon">
                    <Icon size={20} strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="st-panel-title">{title}</h2>
                    <p>{desc}</p>
                  </div>
                </header>

                <div className="ac-panel-body">
                  {key === 'profile' && (
                    <ProfileForm session={session} onChanged={refresh} />
                  )}
                  {key === 'email' && (
                    <EmailForm session={session} onChanged={refresh} />
                  )}
                  {key === 'password' && (
                    <PasswordForm session={session} onTokenChange={setToken} />
                  )}
                  {key === 'appearance' && <ColourSettings session={session} />}
                  {key === 'tooltips' && <TooltipSettings />}
                </div>
              </div>
            ),
          )}
        </div>
      </div>
    </PageFrame>
  )
}

// ─── Couleur de l'interface ─────────────────────────────────

const SAVE_DELAY = 600

function ColourSettings({ session }: { session: Session }) {
  const prefs = usePrefs()
  const palette = prefs.palette ?? DEFAULT_PALETTE
  const [notice, setNotice] = useState<Notice>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const fail = () =>
    setNotice({
      kind: 'error',
      text: 'Could not save to your account. The colour applies on this device only.',
    })

  const choose = (slot: number) => {
    setNotice(null)
    setPrefs({ colour: slot, palette })
    // Pastille active partagée avec le plugin (rien à envoyer pour le bleu du site)
    if (slot > 0) {
      api
        .updatePalette(session.token, session.profile.id, {
          last_color_id: slot,
        })
        .catch(fail)
    }
  }

  // Aperçu immédiat, envoi au compte une fois le choix posé
  const edit = (slot: number, colour: string) => {
    setNotice(null)
    const next = palette.map((c, i) => (i === slot - 1 ? colour : c))
    setPrefs({ palette: next, colour: slot })
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      api
        .updatePalette(session.token, session.profile.id, {
          colors: [{ id: slot, color: colour.toUpperCase() }],
          last_color_id: slot,
        })
        .catch(fail)
    }, SAVE_DELAY)
  }

  const options = [
    { slot: 0, colour: SITE_ACCENT, label: 'Harmonia blue', hint: 'Default' },
    ...palette.map((colour, i) => ({
      slot: i + 1,
      colour,
      label: `Colour ${i + 1}`,
      hint: colour.toUpperCase(),
    })),
  ]

  return (
    <>
      <fieldset className="st-fieldset">
        <legend className="st-legend">Colour of the site</legend>
        <div className="st-swatches">
          {options.map(({ slot, colour, label, hint }) => (
            <label
              key={slot}
              className={`st-swatch${prefs.colour === slot ? ' is-active' : ''}`}
            >
              <input
                type="radio"
                name="st-colour"
                className="sr-only"
                checked={prefs.colour === slot}
                onChange={() => choose(slot)}
              />
              <span
                className="st-swatch-dot"
                style={{ background: colour }}
                aria-hidden="true"
              />
              <span className="st-swatch-text">
                <span>{label}</span>
                <span className="st-swatch-hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {prefs.colour > 0 && (
        <div className="st-edit">
          <label className="st-edit-label" htmlFor="st-colour-input">
            Edit colour {prefs.colour}
          </label>
          <input
            id="st-colour-input"
            type="color"
            className="st-colour-input"
            value={palette[prefs.colour - 1].toLowerCase()}
            onChange={(e) => edit(prefs.colour, e.target.value)}
          />
          <span className="st-edit-hex">
            {palette[prefs.colour - 1].toUpperCase()}
          </span>
        </div>
      )}

      <p className="am-hint">
        Very dark colours are lightened on the site so text stays readable.
      </p>
      <NoticeBox notice={notice} />
    </>
  )
}

// ─── Info-bulles ─────────────────────────────────────────────

const TOOLTIP_LEVELS: { value: TooltipLevel; label: string; hint: string }[] = [
  {
    value: 'all',
    label: 'All tooltips',
    hint: 'Sound parameters and interface (badges, buttons, stats).',
  },
  {
    value: 'audio',
    label: 'Sound parameters only',
    hint: 'Explains each parameter of a preset (cutoff, attack…).',
  },
  {
    value: 'none',
    label: 'None',
    hint: 'For when you already know your way around.',
  },
]

function TooltipSettings() {
  const { tooltips } = usePrefs()
  return (
    <>
      <fieldset className="st-fieldset">
        <legend className="st-legend">Show tooltips</legend>
        <div className="st-options">
          {TOOLTIP_LEVELS.map(({ value, label, hint }) => (
            <label
              key={value}
              className={`st-option${tooltips === value ? ' is-active' : ''}`}
            >
              <input
                type="radio"
                name="st-tooltips"
                checked={tooltips === value}
                onChange={() => setPrefs({ tooltips: value })}
              />
              <span className="st-option-text">
                <span className="st-option-label">{label}</span>
                <span className="st-option-hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="st-try">
        <span className="st-try-title">Try it: hover these</span>
        <Tip
          kind="audio"
          text="Frequency where the filter starts (20 Hz – 20 kHz)."
          className="st-try-chip"
        >
          <span tabIndex={0}>Cutoff · sound parameter</span>
        </Tip>
        <Tip
          kind="interface"
          text="Number of times this preset was added to a list."
          className="st-try-chip"
        >
          <span tabIndex={0}>Adds · interface</span>
        </Tip>
      </div>
    </>
  )
}
