import { type ReactNode } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { errorMessage } from '../lib/errors'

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
