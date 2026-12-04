import { useState } from 'react'
import { UserMinus } from 'lucide-react'
import { NoticeBox } from '../../../ui/forms'
import { useAction } from '../../../hooks/useAction'
import { routes } from '../../../lib/router'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { STATUS_LABELS, displayName, formatDate } from '../format'
import { useCommunity } from '../session'
import { AuthorChip } from '../components/PresetRow'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { Modal } from '../../../ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { type DialogProps } from './types'
import { FriendPicker } from './pickers'
import '../community.css'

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
