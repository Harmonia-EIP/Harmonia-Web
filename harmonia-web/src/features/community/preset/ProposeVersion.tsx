import { useRef, useState, type ChangeEvent } from 'react'
import { FileUp, Library, Lightbulb, Search, X } from 'lucide-react'
import * as api from '../api'
import { useCommunity } from '../session'
import { diffParameters, readPresetFile } from '../presetFile'
import { ChangesDetails } from '../components/ParamsTable'
import { ModelChip } from '../components/PresetRow'
import { engineLabel, formatDate } from '../format'
import { Modal } from '../../../ui/Modal'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { useResource } from '../../../hooks/useResource'
import '../community.css'

/** Version jointe à un commentaire : d'où elle vient et ses paramètres. */
export type Attached = {
  /** Nom du fichier ou du preset, pour s'y retrouver */
  label: string
  parameters: Record<string, number>
}

/**
 * Choix du preset d'une version (onglet Versions) : un fichier .json
 * téléchargé (format du plugin) ou un preset de « My presets ». Montre ce qui
 * change par rapport au preset avant l'envoi.
 */
export function ProposeVersion({
  preset,
  value,
  onChange,
  disabled,
}: {
  preset: api.PresetDetail
  value: Attached | null
  onChange: (v: Attached | null) => void
  disabled?: boolean
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  const attach = (label: string, parameters: Record<string, number>) => {
    if (diffParameters(preset.parameters, parameters).length === 0) {
      setError('This version has exactly the same parameters as the preset.')
      return
    }
    setError(null)
    onChange({ label, parameters })
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // re-choisir le même fichier
    if (!file) return
    try {
      const read = readPresetFile(await file.text())
      attach(read.name ?? file.name.replace(/\.json$/i, ''), read.parameters)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.')
    }
  }

  if (value) {
    const changes = diffParameters(preset.parameters, value.parameters)
    return (
      <div className="cm-proposal" aria-label="Proposed version">
        <p className="cm-proposal-head">
          <Lightbulb size={14} strokeWidth={2} aria-hidden="true" />
          <strong>Your version</strong>
          <span className="cm-proposal-name">{value.label}</span>
          <button
            type="button"
            className="cm-link-btn"
            onClick={() => onChange(null)}
            disabled={disabled}
          >
            <X size={14} strokeWidth={2} />
            Change
          </button>
        </p>
        <ChangesDetails changes={changes} />
      </div>
    )
  }

  return (
    <div className="cm-propose">
      <span className="cm-propose-label">Your version:</span>
      <button
        type="button"
        className="am-chip-btn"
        disabled={disabled}
        onClick={() => fileInput.current?.click()}
      >
        <FileUp size={14} strokeWidth={2} />
        JSON file
      </button>
      <button
        type="button"
        className="am-chip-btn"
        disabled={disabled}
        onClick={() => setPicking(true)}
      >
        <Library size={14} strokeWidth={2} />
        From my presets
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label="Preset file (.json)"
        hidden
        onChange={(e) => void onFile(e)}
      />
      {error && (
        <p className="cm-propose-error" role="alert">
          {error}
        </p>
      )}
      {picking && (
        <MyPresetPicker
          base={preset}
          onClose={() => setPicking(false)}
          onPick={(p) => {
            setPicking(false)
            attach(p.name, p.parameters)
          }}
        />
      )}
    </div>
  )
}

/** Liste « My presets » (bibliothèque) pour choisir la version à proposer. */
function MyPresetPicker({
  base,
  onPick,
  onClose,
}: {
  /** Preset ouvert : exclu de la liste, sert à compter les changements */
  base: api.PresetDetail
  onPick: (p: api.PresetDetail) => void
  onClose: () => void
}) {
  const { token } = useCommunity()
  const res = useResource(() => api.getLibrary(token), `library-${token}`)
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const items =
    res.data?.items.filter(
      ({ preset: p }) => p.id !== base.id && p.name.toLowerCase().includes(q),
    ) ?? []

  return (
    <Modal title="Pick one of your presets" onClose={onClose}>
      <p className="hm-modal-sub">
        Its parameters are compared with this preset before you post.
      </p>
      <div className="ac-search">
        <Search size={15} strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search by name"
          aria-label="Search my presets"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty>
          {q
            ? 'No preset matches this name.'
            : 'No other preset in My presets yet.'}
        </Empty>
      ) : (
        <ul className="cm-pick-list">
          {items.map(({ preset: p, added_at }) => {
            const changed = diffParameters(base.parameters, p.parameters).length
            return (
              <li key={p.id}>
                <button type="button" onClick={() => onPick(p)}>
                  <span className="cm-pick-top">
                    <span className="cm-pick-name">{p.name}</span>
                    <ModelChip preset={p} />
                    <span className="cm-pick-engine">
                      {engineLabel(p.parameters)}
                    </span>
                  </span>
                  <span className="cm-pick-meta">
                    <span>
                      {p.is_owner
                        ? `Made by me · saved ${formatDate(p.created_at)}`
                        : `by ${p.author.username} · added ${formatDate(added_at)}`}
                    </span>
                    <span>
                      {changed === 0
                        ? 'Same as this preset'
                        : `${changed} change${changed === 1 ? '' : 's'} vs this preset`}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}
