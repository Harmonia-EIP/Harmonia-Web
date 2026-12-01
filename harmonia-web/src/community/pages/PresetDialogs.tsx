import { useState, type FormEvent } from 'react'
import { UserMinus } from 'lucide-react'
import { Field, NoticeBox } from '../../components/accountUi'
import { useAction } from '../../components/useAction'
import * as api from '../api'
import { errorMessage } from '../errors'
import { STATUS_LABELS, displayName, formatDate } from '../format'
import { useCommunity } from '../session'
import { AuthorChip, Empty, ErrorState, Loading, Modal } from '../ui'
import { useResource } from '../useResource'

type DialogProps = {
  preset: api.PresetDetail
  onClose: () => void
  /** Preset renvoyé par l'API après l'action (statut compris). */
  onChanged: (preset: api.PresetDetail) => void
}

/**
 * Modifier un preset (F24) : nom, description, tags. Les paramètres sont
 * figés : on ne peut jamais les modifier depuis le web.
 */
export function EditPresetDialog({ preset, onClose, onChanged }: DialogProps) {
  const { token } = useCommunity()
  const [name, setName] = useState(preset.name)
  const [description, setDescription] = useState(preset.description ?? '')
  const [tags, setTags] = useState<string[]>(preset.tags)
  const { busy, notice, run } = useAction(errorMessage)
  const tagList = useResource(() => api.getTags(), 'tags')

  const changes: api.PresetChanges = {}
  if (name.trim() !== preset.name) changes.name = name.trim()
  if (description.trim() !== (preset.description ?? ''))
    changes.description = description.trim()
  if ([...tags].sort().join() !== [...preset.tags].sort().join())
    changes.tags = tags
  const dirty = Object.keys(changes).length > 0

  const toggleTag = (slug: string) =>
    setTags((prev) =>
      prev.includes(slug)
        ? prev.filter((t) => t !== slug)
        : prev.length >= api.LIMITS.tags
          ? prev
          : [...prev, slug],
    )

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!dirty) return
    run(async () => {
      if (!name.trim()) throw new Error('The name cannot be empty.')
      const updated = await api.updatePreset(token, preset.id, changes)
      onChanged(updated)
      onClose()
    })
  }

  return (
    <Modal title="Edit preset" onClose={onClose}>
      <p className="hm-modal-sub">
        The sound itself can’t change: parameters are fixed once saved.
      </p>
      <form onSubmit={onSubmit}>
        <Field
          label={`Name (${name.length}/${api.LIMITS.name})`}
          value={name}
          maxLength={api.LIMITS.name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label className="hm-field-label" htmlFor="cm-desc">
          Description ({description.length}/{api.LIMITS.description})
        </label>
        <textarea
          id="cm-desc"
          className="hm-textarea"
          rows={4}
          maxLength={api.LIMITS.description}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <fieldset className="cm-chipset">
          <legend className="hm-field-label">
            Tags ({tags.length}/{api.LIMITS.tags})
          </legend>
          {tagList.error ? (
            <ErrorState error={tagList.error} />
          ) : !tagList.data ? (
            <Loading label="Loading tags…" />
          ) : (
            tagList.data.map((t) => {
              const checked = tags.includes(t.slug)
              const full = !checked && tags.length >= api.LIMITS.tags
              return (
                <label
                  key={t.slug}
                  className={`ac-chip${checked ? ' is-active' : ''}${full ? ' is-disabled' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    disabled={full}
                    onChange={() => toggleTag(t.slug)}
                  />
                  {t.label}
                </label>
              )
            })
          )}
        </fieldset>

        <NoticeBox notice={notice} />
        <div className="cm-modal-actions">
          <button type="button" className="am-chip-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="hm-modal-submit cm-submit"
            disabled={busy || !dirty}
          >
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Gérer les partages (F26) : avec quels amis ce preset est partagé. */
export function SharesDialog({ preset, onClose, onChanged }: DialogProps) {
  const { token } = useCommunity()
  const shares = useResource(
    () => api.getShares(token, preset.id),
    `shares-${preset.id}`,
  )
  const friends = useResource(() => api.getFriends(token), 'friends')
  const [selected, setSelected] = useState<number[]>([])
  const [status, setStatus] = useState(preset.status)
  const { busy, notice, setNotice, run } = useAction(errorMessage)

  const sharedIds = new Set(shares.data?.map((s) => s.id))
  const candidates = friends.data?.filter((f) => !sharedIds.has(f.id)) ?? []

  const apply = (updated: api.PresetDetail, message: string) => {
    setStatus(updated.status)
    onChanged(updated)
    setNotice({
      kind: 'ok',
      text: `${message} The preset is now ${STATUS_LABELS[updated.status]}.`,
    })
  }

  const share = () =>
    run(async () => {
      const updated = await api.sharePreset(token, preset.id, selected)
      setSelected([])
      await shares.reload()
      apply(updated, 'Shared.')
    })

  const unshare = (user: api.Share) =>
    run(async () => {
      const updated = await api.unsharePreset(token, preset.id, user.id)
      await shares.reload()
      apply(updated, `Stopped sharing with ${displayName(user)}.`)
    })

  return (
    <Modal title="Share with friends" onClose={onClose}>
      <p className="hm-modal-sub">
        Shared presets are visible to you and the friends you pick. Current
        status: <strong>{STATUS_LABELS[status]}</strong>.
      </p>

      <h3 className="cm-subtitle">Shared with</h3>
      {shares.error ? (
        <ErrorState error={shares.error} />
      ) : !shares.data ? (
        <Loading />
      ) : shares.data.length === 0 ? (
        <Empty>Not shared with anyone yet.</Empty>
      ) : (
        <ul className="cm-people">
          {shares.data.map((s) => (
            <li key={s.id}>
              <AuthorChip author={s} />
              <small>since {formatDate(s.shared_at)}</small>
              <button
                type="button"
                className="am-chip-btn"
                disabled={busy}
                onClick={() => unshare(s)}
              >
                <UserMinus size={14} strokeWidth={2} />
                Stop sharing
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 className="cm-subtitle">Add friends</h3>
      {friends.error ? (
        <ErrorState error={friends.error} />
      ) : !friends.data ? (
        <Loading />
      ) : friends.data.length === 0 ? (
        <Empty>
          You have no friends yet. <a href="#/friends">Add some</a> to share
          presets with them.
        </Empty>
      ) : candidates.length === 0 ? (
        <Empty>Already shared with all your friends.</Empty>
      ) : (
        <fieldset className="cm-chipset">
          <legend className="sr-only">Friends to share with</legend>
          {candidates.map((f) => {
            const checked = selected.includes(f.id)
            return (
              <label
                key={f.id}
                className={`ac-chip${checked ? ' is-active' : ''}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() =>
                    setSelected((prev) =>
                      checked
                        ? prev.filter((id) => id !== f.id)
                        : [...prev, f.id],
                    )
                  }
                />
                {displayName(f)}
              </label>
            )
          })}
        </fieldset>
      )}

      <NoticeBox notice={notice} />
      <div className="cm-modal-actions">
        <button type="button" className="am-chip-btn" onClick={onClose}>
          Done
        </button>
        {candidates.length > 0 && (
          <button
            type="button"
            className="hm-modal-submit cm-submit"
            disabled={busy || selected.length === 0}
            onClick={share}
          >
            {busy
              ? 'Sharing…'
              : `Share with ${selected.length || ''} friend${selected.length === 1 ? '' : 's'}`}
          </button>
        )}
      </div>
    </Modal>
  )
}
