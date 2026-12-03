import { type ReactNode } from 'react'
import { Cpu, Download } from 'lucide-react'
import { Avatar } from '../../../ui/forms'
import Tip from '../../../ui/Tip'
import { routes } from '../../../lib/router'
import type { Author, PresetSummary } from '../api'
import { displayName, presetModel } from '../format'
import '../community.css'
import { StatusBadge } from './StatusSelect'
import { RatingSummary } from './Rating'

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

/** Modèle IA qui a généré le preset (rien si inconnu), comme l'historique. */
export function ModelChip({
  preset,
}: {
  preset: { model_id?: string | null; model_name?: string | null }
}) {
  const model = presetModel(preset)
  if (!model) return null
  return (
    <Tip
      kind="interface"
      className="cm-model"
      text={`AI model that generated this sound: ${model}`}
    >
      <Cpu size={12} strokeWidth={2} aria-hidden="true" />
      <span>{model}</span>
    </Tip>
  )
}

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
          <ModelChip preset={preset} />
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
