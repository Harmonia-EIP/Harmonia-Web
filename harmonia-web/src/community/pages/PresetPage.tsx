import { useState } from 'react'
import {
  EyeOff,
  ListMinus,
  ListPlus,
  Pencil,
  Share2,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { navigate, routes, useHashLocation } from '../../router'
import * as api from '../api'
import { errorMessage } from '../errors'
import { STATUS_HINTS, STATUS_LABELS, displayName, formatDate } from '../format'
import Frame from '../Frame'
import { useCommunity } from '../session'
import {
  AuthorChip,
  ConfirmDialog,
  ErrorState,
  Loading,
  OriginBadge,
  ParamsTable,
  RatingSummary,
  StarInput,
  StatusBadge,
  TagList,
} from '../ui'
import { useResource } from '../useResource'
import Comments from './Comments'
import { EditPresetDialog, SharesDialog } from './PresetDialogs'
import Versions from './Versions'

type Tab = 'info' | 'comments' | 'versions'
const TABS: { key: Tab; label: string }[] = [
  { key: 'info', label: 'Info' },
  { key: 'comments', label: 'Comments' },
  { key: 'versions', label: 'Versions' },
]
const STATUSES: api.PresetStatus[] = ['private', 'shared', 'published']

type Dialog = 'edit' | 'shares' | 'delete' | null

/** Page d'un preset : infos, commentaires, versions (F21–F33). */
export default function PresetPage({ id }: { id: number }) {
  const { token, me, isModerator, requestSignIn, toast } = useCommunity()
  const { query } = useHashLocation()
  const tab = (TABS.find((t) => t.key === query.get('tab'))?.key ??
    'info') as Tab
  const highlight = Number(query.get('comment')) || null
  const [dialog, setDialog] = useState<Dialog>(null)
  const [busy, setBusy] = useState(false)

  const res = useResource(() => api.getPreset(token, id), `${token}|${id}`)
  const preset = res.data

  /** Applique la réponse de l'API (jamais de statut deviné côté front). */
  const act = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  if (res.error || !preset) {
    return (
      <Frame active={null}>
        {res.error ? <ErrorState error={res.error} /> : <Loading />}
      </Frame>
    )
  }

  const owner = preset.is_owner
  const published = preset.status === 'published'
  const canRate = !owner && published
  const update = (p: api.PresetDetail) => res.setData(p)

  const setStatus = (status: api.PresetStatus) =>
    act(async () => {
      const updated = await api.setPresetStatus(token, preset.id, status)
      update(updated)
      toast({ kind: 'ok', text: `Status: ${STATUS_LABELS[updated.status]}.` })
    })

  const unpublish = () =>
    act(async () => {
      const updated = await api.unpublishPreset(token, preset.id)
      update(updated)
      toast({
        kind: 'ok',
        text: `Unpublished. Status: ${STATUS_LABELS[updated.status]}.`,
      })
    })

  const rate = (stars: number) =>
    act(async () => {
      if (!token) return requestSignIn()
      const r = await api.ratePreset(token, preset.id, stars)
      update({ ...preset, ...r })
    })

  const unrate = () =>
    act(async () => {
      const r = await api.unratePreset(token, preset.id)
      update({ ...preset, ...r })
    })

  const toggleLibrary = () =>
    act(async () => {
      if (!token) return requestSignIn()
      if (preset.in_library) {
        await api.removeFromLibrary(token, preset.id)
        toast({ kind: 'ok', text: 'Removed from your list.' })
      } else {
        await api.addToLibrary(token, preset.id)
        toast({ kind: 'ok', text: 'Added to your list.' })
      }
      // Compteurs et in_library relus depuis le serveur
      await res.reload()
    })

  return (
    <Frame active={owner ? 'mine' : null}>
      <header className="cm-preset-head">
        <div className="cm-preset-title">
          <h1 className="hm-project-title cm-title">{preset.name}</h1>
          <div className="cm-row-meta">
            <AuthorChip author={preset.author} />
            <OriginBadge origin={preset.origin} />
            <StatusBadge status={preset.status} />
            <TagList tags={preset.tags} />
          </div>

          {preset.is_remix && (
            <p className="cm-remix">
              {preset.remix_of ? (
                <>
                  Remix of{' '}
                  <a href={routes.preset(preset.remix_of.id)}>
                    {preset.remix_of.name}
                  </a>{' '}
                  by {displayName(preset.remix_of.author)}
                </>
              ) : (
                'Original preset deleted or unavailable'
              )}
            </p>
          )}
        </div>

        <dl className="cm-preset-stats">
          <div>
            <dt>Rating</dt>
            <dd>
              <RatingSummary
                avg={preset.rating_avg}
                count={preset.rating_count}
              />
            </dd>
          </div>
          <div>
            <dt>In lists</dt>
            <dd>{preset.saves_count}</dd>
          </div>
          <div>
            <dt>{preset.published_at ? 'Published' : 'Created'}</dt>
            <dd>{formatDate(preset.published_at ?? preset.created_at)}</dd>
          </div>
        </dl>
      </header>

      {preset.description && (
        <p className="cm-description">{preset.description}</p>
      )}

      {/* ── Actions ─────────────────────────────── */}
      <div className="cm-actions">
        {owner ? (
          <>
            <button
              type="button"
              className="am-chip-btn"
              onClick={() => setDialog('edit')}
            >
              <Pencil size={14} strokeWidth={2} />
              Edit
            </button>
            <label className="cm-select">
              <span>Status</span>
              <select
                value={preset.status}
                disabled={busy}
                onChange={(e) =>
                  void setStatus(e.target.value as api.PresetStatus)
                }
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s} title={STATUS_HINTS[s]}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="am-chip-btn"
              onClick={() => setDialog('shares')}
            >
              <Share2 size={14} strokeWidth={2} />
              Manage sharing
            </button>
            {published && (
              <button
                type="button"
                className="am-chip-btn"
                disabled={busy}
                onClick={() => void unpublish()}
              >
                <EyeOff size={14} strokeWidth={2} />
                Unpublish
              </button>
            )}
            <button
              type="button"
              className="am-chip-btn cm-danger-btn"
              onClick={() => setDialog('delete')}
            >
              <Trash2 size={14} strokeWidth={2} />
              Delete
            </button>
          </>
        ) : (
          <>
            {canRate &&
              (me ? (
                <div className="cm-rate">
                  <span>Your rating</span>
                  <StarInput
                    value={preset.my_rating}
                    onChange={(n) => void rate(n)}
                    disabled={busy}
                  />
                  {preset.my_rating !== null && (
                    <button
                      type="button"
                      className="cm-link-btn"
                      disabled={busy}
                      onClick={() => void unrate()}
                    >
                      Remove my rating
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="am-chip-btn"
                  onClick={requestSignIn}
                >
                  Sign in to rate
                </button>
              ))}
            <button
              type="button"
              className="am-chip-btn"
              disabled={busy}
              onClick={() => void toggleLibrary()}
            >
              {preset.in_library ? (
                <>
                  <ListMinus size={14} strokeWidth={2} />
                  Remove from my list
                </>
              ) : (
                <>
                  <ListPlus size={14} strokeWidth={2} />
                  Add to my list
                </>
              )}
            </button>
          </>
        )}

        {isModerator && !owner && (
          <div className="cm-moderation" role="group" aria-label="Moderation">
            <ShieldAlert size={14} strokeWidth={2} aria-hidden="true" />
            <span>Moderation</span>
            {published && (
              <button
                type="button"
                className="am-chip-btn"
                disabled={busy}
                onClick={() => void unpublish()}
              >
                Unpublish
              </button>
            )}
            <button
              type="button"
              className="am-chip-btn cm-danger-btn"
              onClick={() => setDialog('delete')}
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* ── Onglets ─────────────────────────────── */}
      <nav className="am-tabs cm-tabs" aria-label="Preset sections">
        {TABS.map((t) => (
          <a
            key={t.key}
            className="am-tab"
            href={routes.preset(preset.id, t.key)}
            aria-current={tab === t.key ? 'page' : undefined}
          >
            {t.label}
          </a>
        ))}
      </nav>

      <section className="hm-section cm-tab-panel">
        {tab === 'info' && <ParamsTable parameters={preset.parameters} />}
        {tab === 'comments' && (
          <Comments preset={preset} highlightId={highlight} />
        )}
        {tab === 'versions' && <Versions preset={preset} />}
      </section>

      {dialog === 'edit' && (
        <EditPresetDialog
          preset={preset}
          onClose={() => setDialog(null)}
          onChanged={update}
        />
      )}
      {dialog === 'shares' && (
        <SharesDialog
          preset={preset}
          onClose={() => setDialog(null)}
          onChanged={update}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete this preset?"
          message={
            <>
              “{preset.name}” will be deleted for good, with all its comments
              and ratings. This cannot be undone.
            </>
          }
          confirmLabel="Delete preset"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api.deletePreset(token, preset.id)
            setDialog(null)
            toast({ kind: 'ok', text: 'Preset deleted.' })
            navigate(owner ? routes.myPresets : routes.gallery)
          }}
        />
      )}
    </Frame>
  )
}
