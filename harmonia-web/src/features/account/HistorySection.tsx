import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  Copy,
  Cpu,
  FileDown,
  ExternalLink,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import Tip from '../../ui/Tip'
import { NoticeBox } from '../../ui/forms'
import { useAction } from '../../hooks/useAction'
import { paramTip } from '../../lib/paramInfo'
import * as api from '../../lib/api/account'
import {
  dateFmt,
  formatValue,
  modelLabel,
  parseParams,
  prettyKey,
  timeAgo,
  toDate,
} from './utils'
import { routes } from '../../lib/router'
import { STATUS_LABELS } from '../community/format'
import { SavePresetDialog } from '../community/dialogs/SavePresetDialog'
import { SectionHead } from '../../ui/SectionHead'
import type { PresetDetail } from '../community/api'
import { downloadPreset } from '../community/presetFile'
import './AccountPage.css'

/**
 * Section « History » de la page compte : générations de l'IA, recherche,
 * tri, sauvegarde dans My presets, suppression.
 */
export default function HistorySection({
  account,
  token,
  onChanged,
}: {
  account: api.Account | null
  token: string
  /** Recharge le compte (après une suppression). */
  onChanged: () => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sort, setSort] = useState<'recent' | 'used' | 'name'>('recent')
  const [shown, setShown] = useState(8)
  const [confirmClear, setConfirmClear] = useState(false)
  const clear = useAction()

  const types = useMemo(() => {
    const map = new Map<string, number>()
    for (const h of account?.history ?? [])
      map.set(h.type, (map.get(h.type) ?? 0) + 1)
    return map
  }, [account])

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

  return (
    <section aria-label="History">
      <SectionHead
        title="History"
        lead="Every sound you generated with the AI. Save the ones you like to My presets."
      />

      {!account ? (
        <p className="ac-empty">Loading your history…</p>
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

            <div
              className="am-tabs ac-sort"
              role="tablist"
              aria-label="Sort history"
            >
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

          {types.size > 1 && (
            <div className="ac-chips">
              <button
                type="button"
                className={`ac-chip${typeFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => {
                  setTypeFilter('all')
                  setShown(8)
                }}
              >
                All · {account.history.length}
              </button>
              {[...types.entries()].map(([type, count]) => (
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
                  token={token}
                  author={account?.username ?? ''}
                  onChanged={onChanged}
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
                      await api.clearHistory(token)
                      await onChanged()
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
  )
}

// ─── Carte d'une génération ─────────────────────────────────

function HistoryCard({
  entry,
  token,
  author,
  onChanged,
}: {
  entry: api.HistoryEntry
  token: string
  /** Pseudo écrit dans le fichier, comme le plugin. */
  author: string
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
              disabled={!canSave}
              onClick={() => downloadPreset(entry.name, numeric, author)}
            >
              <FileDown size={14} strokeWidth={2} />
              Download JSON
            </button>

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
          model={{ id: entry.model_id, name: entry.model_name }}
          onClose={() => setSaving(false)}
          onSaved={setSaved}
        />
      )}
    </article>
  )
}
