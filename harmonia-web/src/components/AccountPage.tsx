import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  LogOut,
  Search,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react'
import PageFrame from './PageFrame'
import Tip from './Tip'
import { Avatar, NoticeBox } from './accountUi'
import { useAction } from './useAction'
import { syncPalette } from './preferences'
import { paramTip } from './paramInfo'
import * as api from './accountApi'
import {
  computeStats,
  dateFmt,
  formatValue,
  modelLabel,
  parseParams,
  prettyKey,
  shortFmt,
  timeAgo,
  toDate,
} from './accountUtils'
import type { useAuth } from './useAuth'
import { routes } from '../router'
import { STATUS_LABELS, historyBadges } from '../community/format'
import { SavePresetDialog } from '../community/pages/PresetDialogs'
import type { PresetDetail } from '../community/api'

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

  const [account, setAccount] = useState<api.Account | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sort, setSort] = useState<'recent' | 'used' | 'name'>('recent')
  const [shown, setShown] = useState(8)
  const [confirmClear, setConfirmClear] = useState(false)
  const clear = useAction()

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
        syncPalette(acc.palette, acc.last_color_id)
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

  const entries = useMemo(() => {
    if (!account) return []
    const q = query.trim().toLowerCase()
    const list = account.history.filter(
      (h) =>
        (typeFilter === 'all' || h.type === typeFilter) &&
        (!q ||
          h.name.toLowerCase().includes(q) ||
          (modelLabel(h) ?? '').toLowerCase().includes(q)),
    )
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'used') {
        return (
          toDate(b.last_used_at ?? b.created_at).getTime() -
          toDate(a.last_used_at ?? a.created_at).getTime()
        )
      }
      return toDate(b.created_at).getTime() - toDate(a.created_at).getTime()
    })
  }, [account, query, typeFilter, sort])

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
      <header className="ac-hero">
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

      <nav className="ac-community-links" aria-label="Community">
        <a className="am-chip-btn" href="#/presets">
          My presets
        </a>
        <a className="am-chip-btn" href="#/shared">
          Shared with me
        </a>
        <a className="am-chip-btn" href="#/friends">
          Friends
        </a>
        <a className="am-chip-btn" href="#/gallery">
          Gallery
        </a>
      </nav>

      {loadError && <NoticeBox notice={{ kind: 'error', text: loadError }} />}

      {/* ── STATS ──────────────────────────────── */}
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

      {/* ── HISTORIQUE ─────────────────────────── */}
      <section className="hm-section">
        <div className="hm-section-head">
          <span className="hm-section-index">01</span>
          <h2 className="hm-section-title">Generation history</h2>
        </div>

        {!account ? (
          !loadError && <p className="ac-empty">Loading your history…</p>
        ) : account.history.length === 0 ? (
          <p className="ac-empty">
            Nothing here yet. Presets you generate while signed in will show up
            here, with all their parameters.
          </p>
        ) : (
          <>
            <div className="ac-toolbar">
              <label className="ac-search">
                <Search size={15} strokeWidth={2} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search by name or model"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setShown(8)
                  }}
                  aria-label="Search generations by name or model"
                />
              </label>

              <div className="am-tabs ac-sort" role="tablist" aria-label="Sort">
                {(
                  [
                    ['recent', 'Newest'],
                    ['used', 'Last used'],
                    ['name', 'Name'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={sort === key}
                    className="am-tab"
                    onClick={() => setSort(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {stats && stats.types.size > 1 && (
              <div className="ac-chips">
                <button
                  type="button"
                  className={`ac-chip${typeFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => {
                    setTypeFilter('all')
                    setShown(8)
                  }}
                >
                  All · {stats.total}
                </button>
                {[...stats.types.entries()].map(([type, count]) => (
                  <button
                    key={type}
                    type="button"
                    className={`ac-chip${typeFilter === type ? ' is-active' : ''}`}
                    onClick={() => {
                      setTypeFilter(type)
                      setShown(8)
                    }}
                  >
                    {type} · {count}
                  </button>
                ))}
              </div>
            )}

            {entries.length === 0 ? (
              <p className="ac-empty">No generation matches your search.</p>
            ) : (
              <div className="ac-entries">
                {entries.slice(0, shown).map((h) => (
                  <HistoryCard
                    key={h.id}
                    entry={h}
                    token={session.token}
                    onChanged={refresh}
                  />
                ))}
              </div>
            )}

            {entries.length > shown && (
              <button
                type="button"
                className="am-chip-btn ac-more"
                onClick={() => setShown((n) => n + 8)}
              >
                Show more ({entries.length - shown})
              </button>
            )}

            <div className="ac-clear">
              {confirmClear ? (
                <>
                  <span>Delete all {account.history.length} generations?</span>
                  <button
                    type="button"
                    className="ac-danger"
                    disabled={clear.busy}
                    onClick={() =>
                      clear.run(async () => {
                        await api.clearHistory(session.token)
                        await refresh()
                        setConfirmClear(false)
                        return 'History cleared.'
                      })
                    }
                  >
                    <Trash2 size={14} strokeWidth={2} />
                    {clear.busy ? 'Deleting…' : 'Yes, delete all'}
                  </button>
                  <button
                    type="button"
                    className="am-chip-btn"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="am-chip-btn"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={14} strokeWidth={2} />
                  Clear history
                </button>
              )}
            </div>
            <NoticeBox notice={clear.notice} />
          </>
        )}
      </section>
    </PageFrame>
  )
}

// ─── Carte d'une génération ─────────────────────────────────

function HistoryCard({
  entry,
  token,
  onChanged,
}: {
  entry: api.HistoryEntry
  token: string
  onChanged: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<PresetDetail | null>(null)
  const { busy, notice, run } = useAction()

  const params = useMemo(
    () => parseParams(entry.parameters),
    [entry.parameters],
  )
  const rows = Object.entries(params)
  const model = modelLabel(entry)
  // Un preset ne garde que les valeurs numériques finies
  const numeric = Object.fromEntries(
    rows.filter(
      (r): r is [string, number] =>
        typeof r[1] === 'number' && Number.isFinite(r[1]),
    ),
  )
  const canSave = Object.keys(numeric).length > 0

  return (
    <article className={`ac-entry${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="ac-entry-head"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ac-entry-main">
          <span className="ac-entry-name">{entry.name}</span>
          <span className="ac-entry-meta">
            Created {timeAgo(toDate(entry.created_at))}
            {entry.last_used_at &&
              ` · used ${timeAgo(toDate(entry.last_used_at))}`}
          </span>
        </span>
        <span className="ac-entry-type">{entry.type}</span>
        {model && (
          <Tip
            kind="interface"
            className="ac-entry-model"
            text={`AI model used for this generation: ${model}`}
          >
            <Cpu size={12} strokeWidth={2} aria-hidden="true" />
            <span>{model}</span>
          </Tip>
        )}
        <span className="ac-entry-count">{rows.length} params</span>
        <ChevronDown size={16} strokeWidth={2} className="ac-entry-chevron" />
      </button>

      {open && (
        <div className="ac-entry-body">
          <dl className="ac-entry-info">
            <div>
              <dt>Model</dt>
              <dd className={model ? '' : 'is-muted'}>
                {model ?? 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{dateFmt.format(toDate(entry.created_at))}</dd>
            </div>
            <div>
              <dt>Last used</dt>
              <dd>
                {dateFmt.format(toDate(entry.last_used_at ?? entry.created_at))}
              </dd>
            </div>
          </dl>

          {rows.length === 0 ? (
            <p className="ac-empty">
              No parameters stored for this generation.
            </p>
          ) : (
            <dl className="ac-params">
              {rows.map(([key, value]) => (
                <div className="ac-param" key={key}>
                  <dt>
                    <Tip kind="audio" text={paramTip(key)}>
                      {prettyKey(key)}
                    </Tip>
                  </dt>
                  <dd>{formatValue(value)}</dd>
                  {typeof value === 'number' && value >= 0 && value <= 1 && (
                    <span className="ac-param-bar" aria-hidden="true">
                      <i style={{ width: `${value * 100}%` }} />
                    </span>
                  )}
                </div>
              ))}
            </dl>
          )}

          <div className="ac-entry-actions">
            {saved ? (
              <a className="am-chip-btn" href={routes.preset(saved.id)}>
                <ExternalLink size={14} strokeWidth={2} />
                Open preset · {STATUS_LABELS[saved.status]}
              </a>
            ) : (
              <button
                type="button"
                className="am-chip-btn"
                disabled={!canSave}
                onClick={() => setSaving(true)}
              >
                <Upload size={14} strokeWidth={2} />
                Save to My presets
              </button>
            )}

            <button
              type="button"
              className="am-chip-btn"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(
                    JSON.stringify(params, null, 2),
                  )
                  return 'Parameters copied as JSON.'
                })
              }
            >
              <Copy size={14} strokeWidth={2} />
              Copy JSON
            </button>

            {confirm ? (
              <>
                <button
                  type="button"
                  className="ac-danger"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api.deleteHistoryEntry(token, entry.id)
                      await onChanged()
                    })
                  }
                >
                  <Check size={14} strokeWidth={2} />
                  {busy ? 'Deleting…' : 'Confirm delete'}
                </button>
                <button
                  type="button"
                  className="am-chip-btn"
                  onClick={() => setConfirm(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="am-chip-btn"
                onClick={() => setConfirm(true)}
              >
                <Trash2 size={14} strokeWidth={2} />
                Delete
              </button>
            )}
          </div>
          <NoticeBox notice={notice} />
        </div>
      )}

      {saving && (
        <SavePresetDialog
          name={entry.name}
          parameters={numeric}
          badges={historyBadges(entry.type)}
          onClose={() => setSaving(false)}
          onSaved={setSaved}
        />
      )}
    </article>
  )
}
