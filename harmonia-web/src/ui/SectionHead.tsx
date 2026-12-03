import { type ReactNode } from 'react'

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
