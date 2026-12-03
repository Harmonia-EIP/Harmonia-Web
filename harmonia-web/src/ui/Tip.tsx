import type { ReactNode } from 'react'
import type { TipKind } from '../lib/preferences'
import { useTip } from './useTip'

/** Entoure un contenu d'une info-bulle (voir useTip). */
export default function Tip({
  kind,
  text,
  className,
  children,
}: {
  kind: TipKind
  text: string | undefined | null
  className?: string
  children: ReactNode
}) {
  const { tipProps, tip } = useTip(kind, text)
  return (
    <span className={className} {...tipProps}>
      {children}
      {tip}
    </span>
  )
}
