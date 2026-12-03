import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Globe, Lock, Users } from 'lucide-react'
import Tip from '../../../ui/Tip'
import type { PresetStatus } from '../api'
import { STATUS_HINTS, STATUS_LABELS } from '../format'
import '../community.css'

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
