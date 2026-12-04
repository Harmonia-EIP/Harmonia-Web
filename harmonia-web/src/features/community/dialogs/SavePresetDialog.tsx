import { useState, type FormEvent } from 'react'
import { Globe, Lock, Users } from 'lucide-react'
import { Field, NoticeBox } from '../../../ui/forms'
import { useAction } from '../../../hooks/useAction'
import { routes } from '../../../lib/router'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { useCommunity } from '../session'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { Modal } from '../../../ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { FriendPicker, TagPicker } from './pickers'
import '../community.css'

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
  model,
  onClose,
  onSaved,
}: {
  name: string
  parameters: Record<string, number>
  /** Modèle IA de la génération, gardé sur le preset */
  model?: { id?: string | null; name?: string | null }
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
        // Modèle IA de la génération : envoyé seulement s'il est connu
        ...(model?.id ? { model_id: model.id } : {}),
        ...(model?.name ? { model_name: model.name } : {}),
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
