import { useState, type FormEvent } from 'react'
import { Globe, Lock, UserMinus, Users } from 'lucide-react'
import { Field, NoticeBox } from '../../components/accountUi'
import { useAction } from '../../components/useAction'
import { routes } from '../../router'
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

  const changes: api.PresetChanges = {}
  if (name.trim() !== preset.name) changes.name = name.trim()
  if (description.trim() !== (preset.description ?? ''))
    changes.description = description.trim()
  if ([...tags].sort().join() !== [...preset.tags].sort().join())
    changes.tags = tags
  const dirty = Object.keys(changes).length > 0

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

        <TagPicker tags={tags} onChange={setTags} />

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
          You have no friends yet. <a href={routes.friends}>Add some</a> to
          share presets with them.
        </Empty>
      ) : candidates.length === 0 ? (
        <Empty>Already shared with all your friends.</Empty>
      ) : (
        <FriendPicker
          friends={candidates}
          selected={selected}
          onChange={setSelected}
        />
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

/** Tags à cocher (liste fixe du backend), 5 au maximum. */
function TagPicker({
  tags,
  onChange,
}: {
  tags: string[]
  onChange: (tags: string[]) => void
}) {
  const tagList = useResource(() => api.getTags(), 'tags')
  const toggle = (slug: string) =>
    onChange(
      tags.includes(slug)
        ? tags.filter((t) => t !== slug)
        : tags.length >= api.LIMITS.tags
          ? tags
          : [...tags, slug],
    )

  return (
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
                onChange={() => toggle(t.slug)}
              />
              {t.label}
            </label>
          )
        })
      )}
    </fieldset>
  )
}

/** Amis à cocher. */
function FriendPicker({
  friends,
  selected,
  onChange,
}: {
  friends: api.Author[]
  selected: number[]
  onChange: (ids: number[]) => void
}) {
  return (
    <fieldset className="cm-chipset">
      <legend className="sr-only">Friends to share with</legend>
      {friends.map((f) => {
        const checked = selected.includes(f.id)
        return (
          <label key={f.id} className={`ac-chip${checked ? ' is-active' : ''}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={checked}
              onChange={() =>
                onChange(
                  checked
                    ? selected.filter((id) => id !== f.id)
                    : [...selected, f.id],
                )
              }
            />
            {displayName(f)}
          </label>
        )
      })}
    </fieldset>
  )
}

type Visibility = 'private' | 'shared' | 'published'

const VISIBILITIES: {
  key: Visibility
  label: string
  hint: string
  Icon: typeof Lock
}[] = [
  { key: 'private', label: 'Private', hint: 'Only you', Icon: Lock },
  { key: 'shared', label: 'Shared', hint: 'Friends you pick', Icon: Users },
  { key: 'published', label: 'Published', hint: 'Everyone', Icon: Globe },
]

/**
 * Sauvegarder une génération de l'historique dans « My presets » (la liste
 * du plugin), et la partager ou la publier directement.
 */
export function SavePresetDialog({
  name: initialName,
  parameters,
  onClose,
  onSaved,
}: {
  name: string
  parameters: Record<string, number>
  onClose: () => void
  onSaved: (preset: api.PresetDetail) => void
}) {
  const { token } = useCommunity()
  const [name, setName] = useState(initialName.slice(0, api.LIMITS.name))
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [visibility, setVisibility] = useState<Visibility>('private')
  const [friendIds, setFriendIds] = useState<number[]>([])
  const friends = useResource(
    visibility === 'shared' ? () => api.getFriends(token) : null,
    `friends-${visibility === 'shared'}`,
  )
  const { busy, notice, run } = useAction(errorMessage)

  const needsFriends = visibility === 'shared' && friendIds.length === 0

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      if (!name.trim()) throw new Error('The name cannot be empty.')
      if (needsFriends) throw new Error('Pick at least one friend.')
      let preset = await api.createPreset(token, {
        name: name.trim(),
        parameters,
        description: description.trim() || undefined,
        tags,
      })
      try {
        if (visibility === 'published')
          preset = await api.setPresetStatus(token, preset.id, 'published')
        if (visibility === 'shared')
          preset = await api.sharePreset(token, preset.id, friendIds)
      } catch (err) {
        // Le preset existe déjà : il reste dans « My presets », en Private
        onSaved(preset)
        throw new Error(
          `Saved to My presets as Private, but it could not be ${visibility}: ${errorMessage(err)}`,
          { cause: err },
        )
      }
      onSaved(preset)
      onClose()
    })
  }

  return (
    <Modal title="Save to My presets" onClose={onClose}>
      <p className="hm-modal-sub">
        It will also show up in the plugin. The sound can’t change once saved.
      </p>
      <form onSubmit={onSubmit}>
        <Field
          label={`Name (${name.length}/${api.LIMITS.name})`}
          value={name}
          maxLength={api.LIMITS.name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label className="hm-field-label" htmlFor="cm-save-desc">
          Description ({description.length}/{api.LIMITS.description})
        </label>
        <textarea
          id="cm-save-desc"
          className="hm-textarea"
          rows={3}
          maxLength={api.LIMITS.description}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <TagPicker tags={tags} onChange={setTags} />

        <fieldset className="cm-visibility">
          <legend className="hm-field-label">Who can see it</legend>
          <div className="cm-visibility-options">
            {VISIBILITIES.map(({ key, label, hint, Icon }) => (
              <label
                key={key}
                className={`cm-visibility-option${visibility === key ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="cm-visibility"
                  className="sr-only"
                  checked={visibility === key}
                  onChange={() => setVisibility(key)}
                />
                <Icon size={16} strokeWidth={2} aria-hidden="true" />
                <span className="cm-visibility-label">{label}</span>
                <small>{hint}</small>
              </label>
            ))}
          </div>
        </fieldset>

        {visibility === 'shared' &&
          (friends.error ? (
            <ErrorState error={friends.error} />
          ) : !friends.data ? (
            <Loading />
          ) : friends.data.length === 0 ? (
            <Empty>
              You have no friends yet. <a href={routes.friends}>Add some</a> to
              share presets with them.
            </Empty>
          ) : (
            <FriendPicker
              friends={friends.data}
              selected={friendIds}
              onChange={setFriendIds}
            />
          ))}

        <NoticeBox notice={notice} />
        <div className="cm-modal-actions">
          <button type="button" className="am-chip-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="hm-modal-submit cm-submit"
            disabled={busy || !name.trim() || needsFriends}
          >
            {busy
              ? 'Saving…'
              : visibility === 'published'
                ? 'Save and publish'
                : visibility === 'shared'
                  ? 'Save and share'
                  : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
