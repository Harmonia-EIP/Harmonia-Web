import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, X } from 'lucide-react'
import { useAction } from '../hooks/useAction'
import { errorMessage } from '../lib/errors'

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
