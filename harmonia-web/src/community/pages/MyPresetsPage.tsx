import { useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { routes } from '../../router'
import * as api from '../api'
import { errorMessage } from '../errors'
import { STATUS_LABELS } from '../format'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { ConfirmDialog, Empty, ErrorState, Loading, PresetRow } from '../ui'
import { useResource } from '../useResource'

const STATUSES: api.PresetStatus[] = ['private', 'shared', 'published']

type Filter = 'all' | 'mine' | 'added'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'mine', label: 'Made by me' },
  { key: 'added', label: 'Added' },
]

/**
 * « My presets » : une seule liste, la même que dans le plugin (GET /library,
 * 100 presets maximum). Elle contient les presets sauvegardés depuis le
 * plugin (ajoutés automatiquement par le backend) et ceux d'autres personnes
 * ajoutés depuis la galerie, un partage ou une version.
 *
 * - Mes presets : statut, ouvrir, supprimer (partout).
 * - Ceux des autres : ouvrir, retirer de la liste.
 */
export default function MyPresetsPage() {
  const { token, toast } = useCommunity()
  const [filter, setFilter] = useState<Filter>('all')
  const [toDelete, setToDelete] = useState<api.PresetDetail | null>(null)
  const [removing, setRemoving] = useState<number | null>(null)

  const res = useResource(
    token ? () => api.getLibrary(token) : null,
    `${token}`,
  )

  const replace = (updated: api.PresetSummary) =>
    res.setData(
      (prev) =>
        prev && {
          ...prev,
          items: prev.items.map((i) =>
            i.preset.id === updated.id
              ? { ...i, preset: { ...i.preset, ...updated } }
              : i,
          ),
        },
    )

  const drop = (presetId: number) =>
    res.setData(
      (prev) =>
        prev && {
          ...prev,
          count: prev.count - 1,
          items: prev.items.filter((i) => i.preset.id !== presetId),
        },
    )

  const changeStatus = async (
    preset: api.PresetDetail,
    status: api.PresetStatus,
  ) => {
    try {
      // Toujours afficher le statut renvoyé par l'API (il peut différer)
      const updated = await api.setPresetStatus(token, preset.id, status)
      replace(updated)
      toast({
        kind: 'ok',
        text: `“${updated.name}” is now ${STATUS_LABELS[updated.status]}.`,
      })
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    }
  }

  const remove = async (preset: api.PresetDetail) => {
    setRemoving(preset.id)
    try {
      await api.removeFromLibrary(token, preset.id)
      drop(preset.id)
      toast({
        kind: 'ok',
        text: `“${preset.name}” removed from your presets.`,
      })
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    } finally {
      setRemoving(null)
    }
  }

  const items = (res.data?.items ?? []).filter(
    ({ preset }) => filter === 'all' || (filter === 'mine') === preset.is_owner,
  )

  return (
    <Frame active="mine">
      <PageHead
        title="My presets"
        lead="The same list as in the plugin: the presets you save from the plugin, and the ones you add from other people."
      >
        {res.data && (
          <span
            className={`cm-counter${res.data.count >= res.data.limit ? ' is-full' : ''}`}
          >
            {res.data.count} / {res.data.limit}
          </span>
        )}
      </PageHead>

      {!token ? (
        <SignInGate what="your presets" />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        <Empty>
          No presets yet. Save a sound from the Harmonia plugin, or add one from
          the gallery: it will show up here and in the plugin.
        </Empty>
      ) : (
        <>
          <div className="am-tabs cm-tabs" role="group" aria-label="Show">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className="am-tab"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <Empty>
              {filter === 'mine'
                ? 'None of your own presets yet. Save one from the plugin.'
                : 'No presets added from other people yet.'}
            </Empty>
          ) : (
            <div className="cm-list">
              {items.map(({ preset: p }) => (
                <PresetRow
                  key={p.id}
                  preset={p}
                  showStatus={p.is_owner}
                  showAuthor={!p.is_owner}
                  actions={
                    p.is_owner ? (
                      <>
                        <label className="cm-select">
                          <span className="sr-only">Status of {p.name}</span>
                          <select
                            value={p.status}
                            onChange={(e) =>
                              void changeStatus(
                                p,
                                e.target.value as api.PresetStatus,
                              )
                            }
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <a className="am-chip-btn" href={routes.preset(p.id)}>
                          Open
                        </a>
                        <button
                          type="button"
                          className="am-chip-btn cm-icon-btn"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => setToDelete(p)}
                        >
                          <Trash2 size={14} strokeWidth={2} />
                        </button>
                      </>
                    ) : (
                      <>
                        <a className="am-chip-btn" href={routes.preset(p.id)}>
                          Open
                        </a>
                        <button
                          type="button"
                          className="am-chip-btn"
                          disabled={removing === p.id}
                          onClick={() => void remove(p)}
                        >
                          <X size={14} strokeWidth={2} />
                          {removing === p.id ? 'Removing…' : 'Remove'}
                        </button>
                      </>
                    )
                  }
                />
              ))}
            </div>
          )}
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this preset?"
          message={
            <>
              “{toDelete.name}” will be deleted for good, for everyone, with all
              its comments and ratings. This cannot be undone.
            </>
          }
          confirmLabel="Delete preset"
          onClose={() => setToDelete(null)}
          onConfirm={async () => {
            await api.deletePreset(token, toDelete.id)
            drop(toDelete.id)
            setToDelete(null)
            toast({ kind: 'ok', text: 'Preset deleted.' })
          }}
        />
      )}
    </Frame>
  )
}
