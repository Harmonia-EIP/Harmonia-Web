import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { href, navigate, routes, useHashLocation } from '../../router'
import * as api from '../api'
import { errorMessage } from '../errors'
import { STATUS_HINTS, STATUS_LABELS } from '../format'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import {
  ConfirmDialog,
  Empty,
  ErrorState,
  Loading,
  Pagination,
  PresetRow,
} from '../ui'
import { useResource } from '../useResource'

const STATUSES: api.PresetStatus[] = ['private', 'shared', 'published']

/** « Mes presets » : tous mes presets, tous statuts, 20 par page (F22–F24). */
export default function MyPresetsPage() {
  const { token, toast } = useCommunity()
  const { query } = useHashLocation()
  const page = Math.max(1, Number(query.get('page')) || 1)
  const [toDelete, setToDelete] = useState<api.PresetSummary | null>(null)

  const res = useResource(
    token ? () => api.getMyPresets(token, page) : null,
    `${token}|${page}`,
  )

  const replace = (updated: api.PresetSummary) =>
    res.setData(
      (prev) =>
        prev && {
          ...prev,
          items: prev.items.map((p) => (p.id === updated.id ? updated : p)),
        },
    )

  const changeStatus = async (
    preset: api.PresetSummary,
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

  return (
    <Frame active="mine">
      <PageHead
        title="My presets"
        lead="Presets you saved from the plugin. They start Private: choose who can see each one."
      />

      {!token ? (
        <SignInGate what="your presets" />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        <Empty>
          No presets yet. Save a sound from the Harmonia plugin and it will show
          up here.
        </Empty>
      ) : (
        <>
          <p className="cm-count">
            {res.data.total} preset{res.data.total === 1 ? '' : 's'}
          </p>
          <div className="cm-list">
            {res.data.items.map((p) => (
              <PresetRow
                key={p.id}
                preset={p}
                showStatus
                showAuthor={false}
                actions={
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
                          <option key={s} value={s} title={STATUS_HINTS[s]}>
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
                }
              />
            ))}
          </div>
          <Pagination
            page={res.data.page}
            total={res.data.total}
            pageSize={res.data.page_size}
            onPage={(n) => navigate(href('/presets', { page: n }))}
          />
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this preset?"
          message={
            <>
              “{toDelete.name}” will be deleted for good, with all its comments
              and ratings. This cannot be undone.
            </>
          }
          confirmLabel="Delete preset"
          onClose={() => setToDelete(null)}
          onConfirm={async () => {
            await api.deletePreset(token, toDelete.id)
            setToDelete(null)
            toast({ kind: 'ok', text: 'Preset deleted.' })
            await res.reload()
          }}
        />
      )}
    </Frame>
  )
}
