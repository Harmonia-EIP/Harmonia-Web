import { useState, type FormEvent } from 'react'
import { Check, UserPlus, X } from 'lucide-react'
import { NoticeBox } from '../../components/accountUi'
import { useAction } from '../../components/useAction'
import * as api from '../api'
import { errorMessage } from '../errors'
import { displayName, formatDate } from '../format'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { AuthorChip, ConfirmDialog, Empty, ErrorState, Loading } from '../ui'
import { useResource } from '../useResource'

/** Amis (F25) : liste, demandes reçues / envoyées, ajout par pseudo. */
export default function FriendsPage() {
  const { token, toast } = useCommunity()
  const friends = useResource(
    token ? () => api.getFriends(token) : null,
    `${token}`,
  )
  const requests = useResource(
    token ? () => api.getFriendRequests(token) : null,
    `${token}`,
  )
  const [toRemove, setToRemove] = useState<api.Friend | null>(null)
  const [pending, setPending] = useState<number | null>(null)

  const reloadAll = async () => {
    await Promise.all([friends.reload(), requests.reload()])
  }

  const onRequest = async (
    request: api.FriendRequest,
    fn: () => Promise<unknown>,
    message: string,
  ) => {
    setPending(request.id)
    try {
      await fn()
      toast({ kind: 'ok', text: message })
      await reloadAll()
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
      await requests.reload()
    } finally {
      setPending(null)
    }
  }

  return (
    <Frame active="friends">
      <PageHead
        title="Friends"
        lead="Friends can see the presets you share with them."
      />

      {!token ? (
        <SignInGate what="your friends" />
      ) : (
        <>
          <AddFriend onAdded={reloadAll} />

          <section className="hm-section" aria-labelledby="incoming-title">
            <h2 className="cm-subtitle" id="incoming-title">
              Requests received
            </h2>
            {requests.error ? (
              <ErrorState error={requests.error} />
            ) : !requests.data ? (
              <Loading />
            ) : requests.data.incoming.length === 0 ? (
              <Empty>No pending requests.</Empty>
            ) : (
              <ul className="cm-people">
                {requests.data.incoming.map((r) => (
                  <li key={r.id}>
                    <AuthorChip author={r.user} />
                    <small>{formatDate(r.created_at)}</small>
                    <button
                      type="button"
                      className="am-chip-btn"
                      disabled={pending === r.id}
                      onClick={() =>
                        void onRequest(
                          r,
                          () => api.acceptFriendRequest(token, r.id),
                          `You are now friends with ${displayName(r.user)}.`,
                        )
                      }
                    >
                      <Check size={14} strokeWidth={2} />
                      Accept
                    </button>
                    <button
                      type="button"
                      className="am-chip-btn"
                      disabled={pending === r.id}
                      onClick={() =>
                        void onRequest(
                          r,
                          () => api.declineFriendRequest(token, r.id),
                          'Request declined.',
                        )
                      }
                    >
                      <X size={14} strokeWidth={2} />
                      Decline
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="hm-section" aria-labelledby="friends-title">
            <h2 className="cm-subtitle" id="friends-title">
              My friends
            </h2>
            {friends.error ? (
              <ErrorState error={friends.error} />
            ) : !friends.data ? (
              <Loading />
            ) : friends.data.length === 0 ? (
              <Empty>
                No friends yet. Add someone by their username above.
              </Empty>
            ) : (
              <ul className="cm-people">
                {friends.data.map((f) => (
                  <li key={f.id}>
                    <AuthorChip author={f} />
                    <small>since {formatDate(f.since)}</small>
                    <button
                      type="button"
                      className="am-chip-btn"
                      onClick={() => setToRemove(f)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="hm-section" aria-labelledby="outgoing-title">
            <h2 className="cm-subtitle" id="outgoing-title">
              Requests sent
            </h2>
            {requests.data && requests.data.outgoing.length === 0 ? (
              <Empty>No requests waiting for an answer.</Empty>
            ) : (
              requests.data && (
                <ul className="cm-people">
                  {requests.data.outgoing.map((r) => (
                    <li key={r.id}>
                      <AuthorChip author={r.user} />
                      <small>{formatDate(r.created_at)}</small>
                      <button
                        type="button"
                        className="am-chip-btn"
                        disabled={pending === r.id}
                        onClick={() =>
                          void onRequest(
                            r,
                            () => api.cancelFriendRequest(token, r.id),
                            'Request cancelled.',
                          )
                        }
                      >
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              )
            )}
          </section>
        </>
      )}

      {toRemove && (
        <ConfirmDialog
          title={`Remove ${displayName(toRemove)}?`}
          message="You will stop seeing each other's shared presets."
          confirmLabel="Remove friend"
          onClose={() => setToRemove(null)}
          onConfirm={async () => {
            await api.removeFriend(token, toRemove.id)
            setToRemove(null)
            toast({ kind: 'ok', text: 'Friend removed.' })
            await friends.reload()
          }}
        />
      )}
    </Frame>
  )
}

function AddFriend({ onAdded }: { onAdded: () => Promise<void> }) {
  const { token } = useCommunity()
  const [username, setUsername] = useState('')
  const { busy, notice, run } = useAction(errorMessage)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const name = username.trim()
    if (!name) return
    run(async () => {
      const result = await api.sendFriendRequest(token, name)
      setUsername('')
      await onAdded()
      // L'autre personne t'avait déjà invité : vous êtes amis tout de suite
      return result.status === 'accepted'
        ? `${name} had already invited you: you are now friends.`
        : `Request sent to ${name}.`
    })
  }

  return (
    <form className="cm-add-friend" onSubmit={onSubmit}>
      <label className="hm-field-label" htmlFor="cm-add-friend">
        Add by username
      </label>
      <div className="cm-inline">
        <input
          id="cm-add-friend"
          className="hm-input"
          value={username}
          maxLength={30}
          autoComplete="off"
          placeholder="username"
          onChange={(e) => setUsername(e.target.value)}
        />
        <button
          type="submit"
          className="hm-modal-submit cm-submit"
          disabled={busy || !username.trim()}
        >
          <UserPlus size={15} strokeWidth={2} />
          {busy ? 'Sending…' : 'Send request'}
        </button>
      </div>
      <NoticeBox notice={notice} />
    </form>
  )
}
