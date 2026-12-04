import { useCallback, useState, type CSSProperties } from 'react'
import {
  Bell,
  ChevronRight,
  KeyRound,
  Mail,
  MessageSquareText,
  Palette,
  Pipette,
  RotateCcw,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import PageFrame from '../../ui/PageFrame'
import Tip from '../../ui/Tip'
import { NoticeBox } from '../../ui/forms'
import { EmailForm, PasswordForm, ProfileForm } from './AccountForms'
import * as api from '../../lib/api/account'
import { useAction } from '../../hooks/useAction'
import type { useAuth } from '../auth/useAuth'
import {
  DEFAULT_PALETTE,
  readableAccent,
  setPrefs,
  syncServerPrefs,
  usePrefs,
  type TooltipLevel,
} from '../../lib/preferences'
import { href, navigate, useHashLocation } from '../../lib/router'
import { errorMessage } from '../../lib/errors'
import './SettingsPage.css'

type Auth = ReturnType<typeof useAuth>
type Session = NonNullable<Auth['session']>

type Tab = 'profile' | 'email' | 'password' | 'colours' | 'tooltips'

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
    key: 'colours',
    label: 'Plugin colours',
    hint: 'Your plugin palette',
    title: 'Plugin colours',
    desc: 'The 3 colours of your Harmonia plugin, saved on your account. The selected one is also used on this site.',
    icon: Palette,
  },
  {
    key: 'tooltips',
    label: 'Tooltips',
    hint: 'Help shown on hover',
    title: 'Tooltips',
    desc: 'Choose which help bubbles appear when you hover or focus an element. Saved on your account, for the site and the plugin.',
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
    syncServerPrefs(account)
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
                  {key === 'colours' && <ColourSettings session={session} />}
                  {key === 'tooltips' && <TooltipSettings session={session} />}
                </div>
              </div>
            ),
          )}
        </div>
      </div>
    </PageFrame>
  )
}

// ─── Couleurs du plugin ──────────────────────────────────────

function ColourSettings({ session }: { session: Session }) {
  const prefs = usePrefs()
  const palette = prefs.palette ?? DEFAULT_PALETTE
  const active = prefs.active
  const current = palette[active - 1]
  // Couleur en cours de réglage dans le color picker, envoyée sur « Save »
  const [draft, setDraft] = useState<string | null>(null)
  const { busy, notice, setNotice, run } = useAction(errorMessage)
  const editing =
    draft !== null && draft.toUpperCase() !== current.toUpperCase()

  const select = (id: number) => {
    if (id === active || busy) return
    setDraft(null)
    const previous = active
    setPrefs({ active: id }) // appliquée tout de suite, annulée si refusée
    void run(async () => {
      try {
        const res = await api.updatePalette(session.token, session.profile.id, {
          last_color_id: id,
        })
        syncServerPrefs(res)
      } catch (e) {
        setPrefs({ active: previous })
        throw e
      }
    })
  }

  const save = () =>
    run(async () => {
      if (!draft) return
      const res = await api.updatePalette(session.token, session.profile.id, {
        colors: [{ id: active, color: draft.toUpperCase() }],
      })
      syncServerPrefs(res)
      setDraft(null)
      return `Colour ${active} saved.`
    })

  return (
    <>
      <fieldset className="st-fieldset">
        <legend className="st-legend">Selected colour</legend>
        <div className="st-swatches">
          {palette.map((colour, i) => {
            const id = i + 1
            const shown = id === active && editing ? draft : colour
            return (
              <label
                key={id}
                className={`st-swatch${id === active ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="st-colour"
                  className="sr-only"
                  checked={id === active}
                  disabled={busy}
                  onChange={() => select(id)}
                />
                <span
                  className="st-swatch-dot"
                  style={{ background: shown }}
                  aria-hidden="true"
                />
                <span className="st-swatch-text">
                  <span>Colour {id}</span>
                  <span className="st-swatch-hint">{shown.toUpperCase()}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <ColourEditor
        key={active}
        id={active}
        saved={current}
        draft={editing ? draft : null}
        busy={busy}
        onDraft={(colour) => {
          setNotice(null)
          setDraft(colour)
        }}
        onSave={save}
        onCancel={() => setDraft(null)}
      />

      <NoticeBox notice={notice} />
    </>
  )
}

/** Couleurs proposées en un clic (celles du plugin, puis quelques autres). */
const SUGGESTED = [
  '#00D4FF',
  '#B884FF',
  '#D4D8DE',
  '#22E58A',
  '#FFC53D',
  '#FF7A45',
  '#FF4D8D',
  '#B26BFF',
]

const HEX = /^#?([0-9a-f]{6})$/i

/**
 * Réglage d'une couleur : grand aperçu cliquable (sélecteur du système),
 * code hexadécimal modifiable, couleurs proposées et rendu sur le site.
 * Rien n'est envoyé avant « Save » (le backend limite les appels).
 */
function ColourEditor({
  id,
  saved,
  draft,
  busy,
  onDraft,
  onSave,
  onCancel,
}: {
  id: number
  saved: string
  draft: string | null
  busy: boolean
  onDraft: (colour: string) => void
  onSave: () => void
  onCancel: () => void
}) {
  const shown = (draft ?? saved).toUpperCase()
  // Texte tapé dans le champ hex, tant qu'il n'est pas un code complet
  const [hexText, setHexText] = useState<string | null>(null)
  const [r, g, b] = readableAccent(shown)
  const raw = shown.match(/[0-9A-F]{2}/g)!.map((x) => parseInt(x, 16))
  const lightened = raw[0] !== r || raw[1] !== g || raw[2] !== b
  const fallback = DEFAULT_PALETTE[id - 1]

  const pick = (colour: string) => {
    setHexText(null)
    onDraft(colour.toUpperCase())
  }

  return (
    <section
      className={`st-editor${draft ? ' is-editing' : ''}`}
      style={
        {
          '--st-colour': shown,
          '--st-readable': `${r} ${g} ${b}`,
        } as CSSProperties
      }
      aria-label={`Colour ${id} editor`}
    >
      <div className="st-editor-main">
        <label className="st-picker">
          <input
            type="color"
            className="st-picker-input"
            aria-label={`Edit colour ${id}`}
            value={shown.toLowerCase()}
            onChange={(e) => pick(e.target.value)}
          />
          <span className="st-picker-dot" aria-hidden="true">
            <Pipette size={18} strokeWidth={2} />
          </span>
        </label>

        <div className="st-editor-fields">
          <p className="st-editor-title">
            Colour {id}
            {draft && <span className="st-editor-dirty">Not saved</span>}
          </p>

          <label className="st-hex">
            <span className="st-hex-hash" aria-hidden="true">
              #
            </span>
            <input
              type="text"
              aria-label={`Hex code of colour ${id}`}
              inputMode="text"
              spellCheck={false}
              maxLength={7}
              value={hexText ?? shown.slice(1)}
              aria-invalid={hexText !== null && !HEX.test(hexText)}
              onChange={(e) => {
                const value = e.target.value.trim()
                setHexText(value)
                const m = value.match(HEX)
                if (m) onDraft(`#${m[1].toUpperCase()}`)
              }}
              onBlur={() => setHexText(null)}
            />
          </label>

          <div
            className="st-suggested"
            role="group"
            aria-label="Suggested colours"
          >
            {SUGGESTED.map((c) => (
              <button
                key={c}
                type="button"
                className="st-suggested-dot"
                style={{ background: c }}
                aria-label={`Use ${c}`}
                aria-pressed={shown === c}
                onClick={() => pick(c)}
              />
            ))}
          </div>
        </div>

        <div className="st-preview" aria-hidden="true">
          <span className="st-preview-label">On the site</span>
          <span className="st-preview-chip">Selected</span>
          <span className="st-preview-btn">Generate</span>
          <span className="st-preview-text">Accent text</span>
        </div>
      </div>

      <div className="st-editor-foot">
        <p className="am-hint">
          {lightened
            ? 'This colour is a bit dark: the site shows it lighter so text stays readable. The plugin keeps it as is.'
            : 'Nothing is sent until you save.'}
        </p>
        <div className="st-editor-actions">
          {shown !== fallback.toUpperCase() && (
            <button
              type="button"
              className="st-link-btn"
              disabled={busy}
              onClick={() => pick(fallback)}
            >
              <RotateCcw size={13} strokeWidth={2} />
              Default
            </button>
          )}
          {draft && (
            <>
              <button
                type="button"
                className="am-chip-btn"
                disabled={busy}
                onClick={() => {
                  setHexText(null)
                  onCancel()
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hm-modal-submit st-save"
                disabled={busy}
                onClick={onSave}
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

// ─── Info-bulles ─────────────────────────────────────────────

const TOOLTIP_OPTIONS: { value: TooltipLevel; label: string; hint: string }[] =
  [
    {
      value: 'all',
      label: 'All tooltips',
      hint: 'Sound parameters and interface (status, buttons, stats).',
    },
    {
      value: 'audio',
      label: 'Sound parameters only',
      hint: 'Explains each parameter of a preset (cutoff, attack…), nothing else.',
    },
    {
      value: 'header',
      label: 'Header and interface only',
      hint: 'Header, buttons, status and stats, without the sound parameters.',
    },
    {
      value: 'none',
      label: 'None',
      hint: 'For when you already know your way around.',
    },
  ]

function TooltipSettings({ session }: { session: Session }) {
  const { tooltips } = usePrefs()
  const { busy, notice, run } = useAction(errorMessage)

  // Appliqué tout de suite, enregistré sur le compte (le plugin le suit),
  // annulé si le serveur refuse.
  const choose = (value: TooltipLevel) => {
    if (value === tooltips) return
    const previous = tooltips
    setPrefs({ tooltips: value })
    void run(async () => {
      try {
        const res = await api.updatePalette(session.token, session.profile.id, {
          tooltip_mode: value,
        })
        syncServerPrefs(res)
      } catch (e) {
        setPrefs({ tooltips: previous })
        throw e
      }
    })
  }

  return (
    <>
      <fieldset className="st-fieldset" disabled={busy}>
        <legend className="st-legend">Show tooltips</legend>
        <div className="st-options">
          {TOOLTIP_OPTIONS.map(({ value, label, hint }) => (
            <label
              key={value}
              className={`st-option${tooltips === value ? ' is-active' : ''}`}
            >
              <input
                type="radio"
                name="st-tooltips"
                checked={tooltips === value}
                onChange={() => choose(value)}
              />
              <span className="st-option-text">
                <span className="st-option-label">{label}</span>
                <span className="st-option-hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <NoticeBox notice={notice} />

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
          text="Number of people who added this preset to their presets."
          className="st-try-chip"
        >
          <span tabIndex={0}>Adds · interface</span>
        </Tip>
      </div>
    </>
  )
}
