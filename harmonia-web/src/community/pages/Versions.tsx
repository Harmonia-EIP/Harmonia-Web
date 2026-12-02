import { useState } from 'react'
import { ListPlus } from 'lucide-react'
import { navigate, routes } from '../../router'
import * as api from '../api'
import { errorMessage } from '../errors'
import { formatDateTime } from '../format'
import { useCommunity } from '../session'
import {
  AuthorChip,
  ChangesTable,
  Empty,
  ErrorState,
  Loading,
  PresetBadges,
} from '../ui'
import { useResource } from '../useResource'

/**
 * Onglet Versions (F33) : les propositions envoyées depuis le plugin.
 * « Ajouter à ma liste » crée une copie privée, marquée comme remix.
 */
export default function Versions({ preset }: { preset: api.PresetDetail }) {
  const { token, requestSignIn, toast } = useCommunity()
  const [saving, setSaving] = useState<number | null>(null)
  const res = useResource(
    () => api.getVersions(token, preset.id),
    `${token}|${preset.id}`,
  )

  const save = async (version: api.Comment) => {
    if (!token) return requestSignIn()
    setSaving(version.id)
    try {
      const copy = await api.saveVersion(token, version.id)
      toast({
        kind: 'ok',
        text: `Added to your presets as “${copy.name}” (private copy).`,
      })
      navigate(routes.preset(copy.id))
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    } finally {
      setSaving(null)
    }
  }

  if (res.error) return <ErrorState error={res.error} />
  if (!res.data) return <Loading />
  if (res.data.length === 0) {
    return (
      <Empty>
        No versions yet. Versions are proposed from the Harmonia plugin, in a
        comment on this preset.
      </Empty>
    )
  }

  return (
    <ul className="cm-versions">
      {res.data.map((v) => (
        <li key={v.id} className="cm-version">
          <header className="cm-comment-head">
            <AuthorChip author={v.author} />
            <time dateTime={v.created_at}>{formatDateTime(v.created_at)}</time>
            {v.proposal && <PresetBadges badges={v.proposal.badges} />}
            <button
              type="button"
              className="am-chip-btn cm-push-right"
              disabled={saving === v.id}
              onClick={() => void save(v)}
            >
              <ListPlus size={14} strokeWidth={2} />
              {saving === v.id ? 'Adding…' : 'Add to my presets'}
            </button>
          </header>
          {v.is_deleted ? (
            <p className="cm-comment-deleted">Comment deleted</p>
          ) : (
            v.body && <p className="cm-comment-body">{v.body}</p>
          )}
          {v.proposal && <ChangesTable changes={v.proposal.changes} />}
        </li>
      ))}
    </ul>
  )
}
