import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  Loader2,
  Lock,
  Star,
  Users,
  X,
} from 'lucide-react'
import { Avatar } from '../components/accountUi'
import Tip from '../components/Tip'
import { paramTip } from '../components/paramInfo'
import { useAction } from '../components/useAction'
import { routes } from '../router'
import type {
  Author,
  ParameterChange,
  PresetStatus,
  PresetSummary,
} from './api'
import { errorMessage } from './errors'
import { displayName, formatParam, STATUS_HINTS, STATUS_LABELS } from './format'
import './community.css'

// ─── Statut ──────────────────────────────────────────────────

export function StatusBadge({ status }: { status: PresetStatus }) {
  return (
    <Tip
      kind="interface"
      text={STATUS_HINTS[status]}
      className={`cm-badge cm-status cm-status--${status}`}
    >
      {STATUS_LABELS[status] ?? status}
    </Tip>
  )
}

const STATUS_ORDER: PresetStatus[] = ['private', 'shared', 'published']
const STATUS_ICONS = { private: Lock, shared: Users, published: Globe }

/**
 * Choix du statut d'un preset : menu aux couleurs du site (le <select> natif
 * s'affiche avec le style du système). Clavier : flèches, Entrée, Échap.
 */
export function StatusSelect({
  value,
  label,
  disabled = false,
  showLabel = false,
  onChange,
}: {
  value: PresetStatus
  /** Nom accessible, ex. « Status of Warm pad ». */
  label: string
  disabled?: boolean
  /** Affiche « Status » devant le bouton. */
  showLabel?: boolean
  onChange: (status: PresetStatus) => void
}) {
  const [open, setOpen] = useState(false)
  const [focus, setFocus] = useState(0)
  const [pos, setPos] = useState({ top: 0, left: 0, minWidth: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const Icon = STATUS_ICONS[value]

  const show = () => {
    const r = buttonRef.current!.getBoundingClientRect()
    const width = Math.max(r.width, 230)
    setPos({
      top: r.bottom + 6,
      left: Math.min(r.left, window.innerWidth - width - 12),
      minWidth: width,
    })
    setFocus(STATUS_ORDER.indexOf(value))
    setOpen(true)
  }

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  const choose = (status: PresetStatus) => {
    close()
    if (status !== value) onChange(status)
  }

  useEffect(() => {
    if (!open) return
    listRef.current?.focus()
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!listRef.current?.contains(t) && !buttonRef.current?.contains(t))
        close(false)
    }
    const onMove = () => close(false)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open])

  const onKey = (e: React.KeyboardEvent) => {
    const last = STATUS_ORDER.length - 1
    if (e.key === 'ArrowDown') setFocus((f) => (f === last ? 0 : f + 1))
    else if (e.key === 'ArrowUp') setFocus((f) => (f === 0 ? last : f - 1))
    else if (e.key === 'Home') setFocus(0)
    else if (e.key === 'End') setFocus(last)
    else if (e.key === 'Enter' || e.key === ' ') choose(STATUS_ORDER[focus])
    else if (e.key === 'Escape') close()
    else if (e.key === 'Tab') close(false)
    else return
    e.preventDefault()
  }

  return (
    <span className="cm-status-select">
      {showLabel && (
        <span className="cm-status-select-label" aria-hidden="true">
          Status
        </span>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={`cm-status-btn cm-status--${value}`}
        aria-label={`${label}: ${STATUS_LABELS[value]}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            show()
          }
        }}
      >
        <Icon size={13} strokeWidth={2} aria-hidden="true" />
        {STATUS_LABELS[value]}
        <ChevronDown
          size={14}
          strokeWidth={2}
          className="cm-status-chevron"
          aria-hidden="true"
        />
      </button>

      {open &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${listId}-${STATUS_ORDER[focus]}`}
            className="cm-status-menu"
            style={{ top: pos.top, left: pos.left, minWidth: pos.minWidth }}
            onKeyDown={onKey}
          >
            {STATUS_ORDER.map((s, i) => {
              const OptionIcon = STATUS_ICONS[s]
              return (
                <li
                  key={s}
                  id={`${listId}-${s}`}
                  role="option"
                  aria-selected={s === value}
                  className={`cm-status-option${i === focus ? ' is-focused' : ''}`}
                  onMouseEnter={() => setFocus(i)}
                  onClick={() => choose(s)}
                >
                  <span
                    className={`cm-status-option-icon cm-status--${s}`}
                    aria-hidden="true"
                  >
                    <OptionIcon size={14} strokeWidth={2} />
                  </span>
                  <span className="cm-status-option-text">
                    <span>{STATUS_LABELS[s]}</span>
                    <small>{STATUS_HINTS[s]}</small>
                  </span>
                  {s === value && (
                    <Check
                      size={15}
                      strokeWidth={2.4}
                      className="cm-status-option-check"
                      aria-hidden="true"
                    />
                  )}
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </span>
  )
}

export function TagList({ tags }: { tags: string[] }) {
  if (!tags.length) return null
  return (
    <ul className="cm-tags" aria-label="Tags">
      {tags.map((t) => (
        <li key={t} className="cm-tag">
          #{t}
        </li>
      ))}
    </ul>
  )
}

export function AuthorChip({ author }: { author: Author | null }) {
  return (
    <span className="cm-author">
      <Avatar url={author?.avatar_url ?? null} name={displayName(author)} />
      <span>{displayName(author)}</span>
    </span>
  )
}

// ─── Notes ───────────────────────────────────────────────────

export function RatingSummary({
  avg,
  count,
}: {
  avg: number | null
  count: number
}) {
  return (
    <span
      className="cm-rating"
      aria-label={
        avg === null
          ? 'No ratings yet'
          : `Rated ${avg.toFixed(1)} out of 5 by ${count} ${count === 1 ? 'person' : 'people'}`
      }
    >
      <Star size={14} strokeWidth={2} aria-hidden="true" />
      <span aria-hidden="true">
        {avg === null ? '—' : avg.toFixed(1)}
        <small> ({count})</small>
      </span>
    </span>
  )
}

/** Étoiles cliquables (1 à 5). */
export function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (stars: number) => void
  disabled?: boolean
}) {
  return (
    <div className="cm-stars" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          className={`cm-star${value !== null && n <= value ? ' is-on' : ''}`}
          disabled={disabled}
          onClick={() => onChange(n)}
        >
          <Star size={22} strokeWidth={1.8} />
        </button>
      ))}
    </div>
  )
}

// ─── États ───────────────────────────────────────────────────

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className="cm-state" role="status">
      <Loader2 size={16} className="cm-spin" aria-hidden="true" />
      {label}
    </p>
  )
}

export function ErrorState({ error }: { error: unknown }) {
  return (
    <p className="cm-state cm-state--error" role="alert">
      <AlertTriangle size={16} aria-hidden="true" />
      {errorMessage(error)}
    </p>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="ac-empty">{children}</p>
}

// ─── Pagination ──────────────────────────────────────────────

export function Pagination({
  page,
  total,
  pageSize,
  onPage,
}: {
  page: number
  total: number
  pageSize: number
  onPage: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <nav className="cm-pagination" aria-label="Pagination">
      <button
        type="button"
        className="am-chip-btn"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft size={14} strokeWidth={2} />
        Previous
      </button>
      <span>
        Page {page} / {pages}
      </span>
      <button
        type="button"
        className="am-chip-btn"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next
        <ChevronRight size={14} strokeWidth={2} />
      </button>
    </nav>
  )
}

// ─── Presets ─────────────────────────────────────────────────

/** Ligne de preset réutilisée par toutes les listes. */
export function PresetRow({
  preset,
  showStatus = false,
  showAuthor = true,
  actions,
}: {
  preset: PresetSummary
  showStatus?: boolean
  showAuthor?: boolean
  actions?: ReactNode
}) {
  return (
    <article className="cm-row">
      <div className="cm-row-main">
        <a className="cm-row-name" href={routes.preset(preset.id)}>
          {preset.name}
        </a>
        <div className="cm-row-meta">
          {showStatus && <StatusBadge status={preset.status} />}
          {showAuthor && <AuthorChip author={preset.author} />}
          <TagList tags={preset.tags} />
        </div>
      </div>
      <div className="cm-row-stats">
        <RatingSummary avg={preset.rating_avg} count={preset.rating_count} />
        <Tip
          kind="interface"
          text="Number of people who added this preset to their presets"
          className="cm-saves"
        >
          <Download size={13} strokeWidth={2} aria-hidden="true" />
          <span aria-hidden="true">{preset.saves_count}</span>
          <span className="sr-only">Added by {preset.saves_count} people</span>
        </Tip>
      </div>
      {actions && <div className="cm-row-actions">{actions}</div>}
    </article>
  )
}

/** Paramètres d'un preset, en lecture seule. */
export function ParamsTable({
  parameters,
}: {
  parameters: Record<string, number>
}) {
  const rows = Object.entries(parameters)
  if (!rows.length) return <Empty>No parameters.</Empty>
  return (
    <dl className="ac-params">
      {rows.map(([key, value]) => (
        <div className="ac-param" key={key}>
          <dt>
            <Tip kind="audio" text={paramTip(key)}>
              {key.replace(/[_-]+/g, ' ')}
            </Tip>
          </dt>
          <dd>{formatParam(value)}</dd>
          {value >= 0 && value <= 1 && (
            <span className="ac-param-bar" aria-hidden="true">
              <i style={{ width: `${value * 100}%` }} />
            </span>
          )}
        </div>
      ))}
    </dl>
  )
}

/** Tableau des paramètres modifiés par une proposition (F32). */
export function ChangesTable({ changes }: { changes: ParameterChange[] }) {
  if (!changes.length) return <Empty>No parameter changed.</Empty>
  return (
    <table className="cm-changes">
      <thead>
        <tr>
          <th scope="col">Parameter</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((c) => (
          <tr key={c.name}>
            <th scope="row">
              <Tip kind="audio" text={paramTip(c.name)}>
                {c.name.replace(/[_-]+/g, ' ')}
              </Tip>
            </th>
            <td>{c.old === null ? <em>added</em> : formatParam(c.old)}</td>
            <td>{c.new === null ? <em>removed</em> : formatParam(c.new)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ─── Sections de la page compte ──────────────────────────────

/** En-tête d'une section (My presets, Friends…) sous le profil. */
export function SectionHead({
  title,
  lead,
  children,
}: {
  title: string
  lead?: string
  children?: ReactNode
}) {
  return (
    <header className="cm-head cm-section-head">
      <div>
        <h2 className="cm-section-title">{title}</h2>
        {lead && <p className="cm-section-lead">{lead}</p>}
      </div>
      {children && <div className="cm-head-actions">{children}</div>}
    </header>
  )
}

// ─── Modales ─────────────────────────────────────────────────

/** Modale accessible : portal, Échap, scroll bloqué, focus rendu à la fermeture. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    dialogRef.current
      ?.querySelector<HTMLElement>(
        'input, textarea, select, button:not(.hm-modal-close)',
      )
      ?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previous?.focus?.()
    }
  }, [])

  return createPortal(
    <div
      className="hm-modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        className="hm-modal cm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          type="button"
          className="hm-modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} strokeWidth={2} />
        </button>
        <h2 className="hm-modal-title" id={titleId}>
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Confirmation d'une action irréversible. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  message: ReactNode
  confirmLabel: string
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const { busy, notice, run } = useAction(errorMessage)
  return (
    <Modal title={title} onClose={onClose}>
      <p className="hm-modal-sub">{message}</p>
      {notice?.kind === 'error' && (
        <p className="cm-state cm-state--error" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          {notice.text}
        </p>
      )}
      <div className="cm-modal-actions">
        <button type="button" className="am-chip-btn" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="ac-danger"
          disabled={busy}
          onClick={() => run(onConfirm)}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
