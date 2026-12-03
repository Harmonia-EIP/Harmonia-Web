import { useState, type FormEvent } from 'react'
import { ListPlus, Lightbulb } from 'lucide-react'
import { navigate, routes } from '../../../lib/router'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { formatDateTime } from '../format'
import { useCommunity } from '../session'
import { AuthorChip } from '../components/PresetRow'
import { ChangesDetails } from '../components/ParamsTable'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { useResource } from '../../../hooks/useResource'
import { useAction } from '../../../hooks/useAction'
import { NoticeBox } from '../../../ui/forms'
import { ProposeVersion, type Attached } from './ProposeVersion'
import '../community.css'

/**
 * Onglet Versions (F31, F33). Une version se propose ici, sur le site
 * uniquement : un commentaire qui contient obligatoirement un preset (fichier
 * .json ou preset de « My presets »). « Add to my presets » crée une copie
 * privée, marquée comme remix.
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

  const form =
    preset.status === 'private' ? (
      <Empty>Versions can't be proposed on a private preset.</Empty>
    ) : token ? (
      <VersionForm preset={preset} onPosted={() => void res.reload()} />
    ) : (
      <button type="button" className="am-chip-btn" onClick={requestSignIn}>
        Sign in to propose a version
      </button>
    )

  return (
    <section aria-label="Versions" className="cm-comments">
      {form}
      {res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.length === 0 ? (
        <Empty>No versions yet.</Empty>
      ) : (
        <VersionList versions={res.data} saving={saving} onSave={save} />
      )}
    </section>
  )
}

/** Proposer une version : preset obligatoire + message. */
function VersionForm({
  preset,
  onPosted,
}: {
  preset: api.PresetDetail
  onPosted: () => void
}) {
  const { token } = useCommunity()
  const [version, setVersion] = useState<Attached | null>(null)
  const [body, setBody] = useState('')
  const { busy, notice, run } = useAction(errorMessage)
  const trimmed = body.trim()

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!version || !trimmed) return
    run(async () => {
      await api.postComment(token, preset.id, trimmed, null, version.parameters)
      setVersion(null)
      setBody('')
      onPosted()
      return 'Version proposed.'
    })
  }

  return (
    <form className="cm-composer cm-version-form" onSubmit={onSubmit}>
      <h3 className="cm-subtitle">
        <Lightbulb size={15} strokeWidth={2} aria-hidden="true" />
        Propose a version
      </h3>
      <ProposeVersion
        preset={preset}
        value={version}
        onChange={setVersion}
        disabled={busy}
      />
      <label className="sr-only" htmlFor={`version-${preset.id}`}>
        Message with your version
      </label>
      <textarea
        id={`version-${preset.id}`}
        className="hm-textarea"
        rows={3}
        maxLength={api.LIMITS.comment}
        placeholder="Explain what you changed and why…"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <NoticeBox notice={notice} />
      <div className="cm-composer-foot">
        <small>
          {version
            ? `${body.length}/${api.LIMITS.comment}`
            : 'Pick a preset first'}
        </small>
        <button
          type="submit"
          className="hm-modal-submit cm-submit"
          disabled={busy || !version || !trimmed}
        >
          {busy ? 'Posting…' : 'Propose version'}
        </button>
      </div>
    </form>
  )
}

function VersionList({
  versions,
  saving,
  onSave,
}: {
  versions: api.Comment[]
  saving: number | null
  onSave: (v: api.Comment) => Promise<void>
}) {
  const save = (v: api.Comment) => void onSave(v)
  return (
    <ul className="cm-versions">
      {versions.map((v) => (
        <li key={v.id} className="cm-version">
          <header className="cm-comment-head">
            <AuthorChip author={v.author} />
            <time dateTime={v.created_at}>{formatDateTime(v.created_at)}</time>
            <button
              type="button"
              className="am-chip-btn cm-push-right"
              disabled={saving === v.id}
              onClick={() => save(v)}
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
          {v.proposal && <ChangesDetails changes={v.proposal.changes} />}
        </li>
      ))}
    </ul>
  )
}
