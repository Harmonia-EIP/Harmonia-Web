import { useState, type FormEvent } from 'react'
import { Field, NoticeBox } from '../../../ui/forms'
import { useAction } from '../../../hooks/useAction'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { useCommunity } from '../session'
import { Modal } from '../../../ui/Modal'
import { type DialogProps } from './types'
import { TagPicker } from './pickers'
import '../community.css'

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
