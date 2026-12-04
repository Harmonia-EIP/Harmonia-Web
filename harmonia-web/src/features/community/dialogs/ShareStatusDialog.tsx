import { useState } from 'react'
import { NoticeBox } from '../../../ui/forms'
import { useAction } from '../../../hooks/useAction'
import { routes } from '../../../lib/router'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { useCommunity } from '../session'
import { AuthorChip } from '../components/PresetRow'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { Modal } from '../../../ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { type DialogProps } from './types'
import { FriendPicker } from './pickers'
import '../community.css'

/**
 * Passer un preset en « Shared » depuis le menu de statut : on choisit
 * d'abord les amis. Le statut ne change qu'à la confirmation (Annuler : rien
 * ne change). Le backend passe un preset privé en Shared au premier partage ;
 * un preset publié reste publié, on le repasse donc en Shared ensuite.
 */
export function ShareStatusDialog({ preset, onClose, onChanged }: DialogProps) {
  const { token } = useCommunity()
  const shares = useResource(
    () => api.getShares(token, preset.id),
    `shares-${preset.id}`,
  )
  const friends = useResource(() => api.getFriends(token), 'friends')
  const [selected, setSelected] = useState<number[]>([])
  const { busy, notice, run } = useAction(errorMessage)

  const already = shares.data ?? []
  const sharedIds = new Set(already.map((s) => s.id))
  const candidates = friends.data?.filter((f) => !sharedIds.has(f.id)) ?? []
  const loading = !shares.data || !friends.data
  const canConfirm = !busy && (selected.length > 0 || already.length > 0)

  const confirm = () =>
    run(async () => {
      let updated = preset
      if (selected.length)
        updated = await api.sharePreset(token, preset.id, selected)
      if (updated.status !== 'shared')
        updated = await api.setPresetStatus(token, preset.id, 'shared')
      onChanged(updated)
      onClose()
    })

  return (
    <Modal title="Share with friends" onClose={onClose}>
      <p className="hm-modal-sub">
        Pick the friends who can see “{preset.name}”. It becomes{' '}
        <strong>Shared</strong> once you confirm.
      </p>

      {shares.error || friends.error ? (
        <ErrorState error={(shares.error ?? friends.error)!} />
      ) : loading ? (
        <Loading />
      ) : (
        <>
          {already.length > 0 && (
            <>
              <h3 className="cm-subtitle">Already shared with</h3>
              <ul className="cm-people">
                {already.map((s) => (
                  <li key={s.id}>
                    <AuthorChip author={s} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {friends.data!.length === 0 ? (
            <Empty>
              You have no friends yet. <a href={routes.friends}>Add some</a> to
              share presets with them.
            </Empty>
          ) : candidates.length > 0 ? (
            <>
              {already.length > 0 && (
                <h3 className="cm-subtitle">Add friends</h3>
              )}
              <FriendPicker
                friends={candidates}
                selected={selected}
                onChange={setSelected}
              />
            </>
          ) : null}
        </>
      )}

      <NoticeBox notice={notice} />
      <div className="cm-modal-actions">
        <button type="button" className="am-chip-btn" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="hm-modal-submit cm-submit"
          disabled={!canConfirm}
          onClick={confirm}
        >
          {busy
            ? 'Sharing…'
            : selected.length
              ? `Share with ${selected.length} friend${selected.length === 1 ? '' : 's'}`
              : 'Make it Shared'}
        </button>
      </div>
    </Modal>
  )
}
