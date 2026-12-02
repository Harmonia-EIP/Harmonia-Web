import { useEffect, useState, type FormEvent } from 'react'
import { CornerDownRight, Lightbulb, Pencil, Trash2 } from 'lucide-react'
import { NoticeBox } from '../../components/accountUi'
import { useAction } from '../../components/useAction'
import * as api from '../api'
import { errorMessage } from '../errors'
import { formatDateTime } from '../format'
import { useCommunity } from '../session'
import {
  AuthorChip,
  ChangesTable,
  ConfirmDialog,
  Empty,
  ErrorState,
  Loading,
  PresetBadges,
  Pagination,
} from '../ui'
import { useResource } from '../useResource'

/** Onglet Commentaires (F30–F32). */
export default function Comments({
  preset,
  highlightId,
}: {
  preset: api.PresetDetail
  highlightId: number | null
}) {
  const { token, requestSignIn } = useCommunity()
  const [page, setPage] = useState(1)
  const res = useResource(
    () => api.getComments(token, preset.id, page),
    `${token}|${preset.id}|${page}`,
  )

  // Notification « commentaire » : on fait défiler jusqu'au commentaire visé.
  useEffect(() => {
    if (!highlightId || !res.data) return
    document
      .getElementById(`comment-${highlightId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlightId, res.data])

  const disabled = preset.status === 'private'

  return (
    <section aria-label="Comments" className="cm-comments">
      {disabled ? (
        <Empty>Comments are disabled on a private preset.</Empty>
      ) : token ? (
        <Composer
          presetId={preset.id}
          placeholder="Share your thoughts on this sound…"
          submitLabel="Post comment"
          onPosted={() => {
            setPage(1)
            void res.reload()
          }}
        />
      ) : (
        <button type="button" className="am-chip-btn" onClick={requestSignIn}>
          Sign in to comment
        </button>
      )}

      {res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        !disabled && <Empty>No comments yet. Be the first!</Empty>
      ) : (
        <>
          <ul className="cm-threads">
            {res.data.items.map((c) => (
              <Thread
                key={c.id}
                comment={c}
                preset={preset}
                highlightId={highlightId}
                onChanged={() => void res.reload()}
              />
            ))}
          </ul>
          <Pagination
            page={res.data.page}
            total={res.data.total}
            pageSize={res.data.page_size}
            onPage={setPage}
          />
        </>
      )}
    </section>
  )
}

function Thread({
  comment,
  preset,
  highlightId,
  onChanged,
}: {
  comment: api.Comment
  preset: api.PresetDetail
  highlightId: number | null
  onChanged: () => void
}) {
  const { token, requestSignIn } = useCommunity()
  // Id du commentaire auquel on répond (le principal ou une réponse)
  const [replyTo, setReplyTo] = useState<api.Comment | null>(null)
  const canReply = preset.status !== 'private'

  const startReply = (target: api.Comment) => {
    if (!token) return requestSignIn()
    setReplyTo(target)
  }

  return (
    <li className="cm-thread">
      <CommentItem
        comment={comment}
        highlighted={comment.id === highlightId}
        onReply={canReply ? startReply : undefined}
        onChanged={onChanged}
      />
      {comment.replies.length > 0 && (
        <ul className="cm-replies">
          {comment.replies.map((r) => (
            <li key={r.id}>
              <CommentItem
                comment={r}
                highlighted={r.id === highlightId}
                onReply={canReply ? startReply : undefined}
                onChanged={onChanged}
              />
            </li>
          ))}
        </ul>
      )}
      {replyTo && (
        <div className="cm-replies">
          <Composer
            presetId={preset.id}
            // Répondre à une réponse envoie son id : le backend la range dans le même fil
            parentId={replyTo.id}
            placeholder={`Reply to ${replyTo.author?.username ?? 'this comment'}…`}
            submitLabel="Reply"
            autoFocus
            onCancel={() => setReplyTo(null)}
            onPosted={() => {
              setReplyTo(null)
              onChanged()
            }}
          />
        </div>
      )}
    </li>
  )
}

function CommentItem({
  comment,
  highlighted,
  onReply,
  onChanged,
}: {
  comment: api.Comment
  highlighted: boolean
  onReply?: (c: api.Comment) => void
  onChanged: () => void
}) {
  const { token, toast } = useCommunity()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <article
      id={`comment-${comment.id}`}
      className={`cm-comment${highlighted ? ' is-highlight' : ''}${comment.is_deleted ? ' is-deleted' : ''}`}
    >
      {comment.is_deleted ? (
        <p className="cm-comment-deleted">Comment deleted</p>
      ) : (
        <>
          <header className="cm-comment-head">
            <AuthorChip author={comment.author} />
            <time dateTime={comment.created_at}>
              {formatDateTime(comment.created_at)}
            </time>
            {comment.is_edited && <span className="cm-edited">edited</span>}
          </header>

          {editing ? (
            <EditForm
              comment={comment}
              onDone={(changed) => {
                setEditing(false)
                if (changed) onChanged()
              }}
            />
          ) : (
            <p className="cm-comment-body">{comment.body}</p>
          )}

          {comment.proposal && (
            <div className="cm-proposal">
              <p className="cm-proposal-head">
                <Lightbulb size={14} strokeWidth={2} aria-hidden="true" />
                <strong>Proposal</strong>
                <PresetBadges badges={comment.proposal.badges} />
                <span>
                  {comment.proposal.changes.length} parameter
                  {comment.proposal.changes.length === 1 ? '' : 's'} changed
                </span>
              </p>
              <ChangesTable changes={comment.proposal.changes} />
            </div>
          )}

          {!editing && (
            <div className="cm-comment-actions">
              {onReply && (
                <button
                  type="button"
                  className="cm-link-btn"
                  onClick={() => onReply(comment)}
                >
                  <CornerDownRight size={14} strokeWidth={2} />
                  Reply
                </button>
              )}
              {comment.can_edit && (
                <button
                  type="button"
                  className="cm-link-btn"
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={14} strokeWidth={2} />
                  Edit
                </button>
              )}
              {comment.can_delete && (
                <button
                  type="button"
                  className="cm-link-btn cm-link-btn--danger"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={14} strokeWidth={2} />
                  Delete
                </button>
              )}
            </div>
          )}
        </>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this comment?"
          message="Replies stay visible below a “Comment deleted” placeholder."
          confirmLabel="Delete comment"
          onClose={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await api.deleteComment(token, comment.id)
            setConfirmDelete(false)
            toast({ kind: 'ok', text: 'Comment deleted.' })
            onChanged()
          }}
        />
      )}
    </article>
  )
}

function Composer({
  presetId,
  parentId,
  placeholder,
  submitLabel,
  autoFocus,
  onCancel,
  onPosted,
}: {
  presetId: number
  parentId?: number
  placeholder: string
  submitLabel: string
  autoFocus?: boolean
  onCancel?: () => void
  onPosted: () => void
}) {
  const { token } = useCommunity()
  const [body, setBody] = useState('')
  const { busy, notice, run } = useAction(errorMessage)
  const trimmed = body.trim()

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!trimmed) return
    run(async () => {
      await api.postComment(token, presetId, trimmed, parentId)
      setBody('')
      onPosted()
    })
  }

  return (
    <form className="cm-composer" onSubmit={onSubmit}>
      <label
        className="sr-only"
        htmlFor={`composer-${presetId}-${parentId ?? 0}`}
      >
        {submitLabel}
      </label>
      <textarea
        id={`composer-${presetId}-${parentId ?? 0}`}
        className="hm-textarea"
        rows={parentId ? 2 : 3}
        maxLength={api.LIMITS.comment}
        placeholder={placeholder}
        value={body}
        autoFocus={autoFocus}
        onChange={(e) => setBody(e.target.value)}
      />
      <NoticeBox notice={notice} />
      <div className="cm-composer-foot">
        <small>
          {body.length}/{api.LIMITS.comment}
        </small>
        {onCancel && (
          <button type="button" className="am-chip-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="hm-modal-submit cm-submit"
          disabled={busy || !trimmed}
        >
          {busy ? 'Posting…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

function EditForm({
  comment,
  onDone,
}: {
  comment: api.Comment
  onDone: (changed: boolean) => void
}) {
  const { token } = useCommunity()
  const [body, setBody] = useState(comment.body ?? '')
  const { busy, notice, run } = useAction(errorMessage)
  const trimmed = body.trim()

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!trimmed) return
    if (trimmed === comment.body) return onDone(false)
    run(async () => {
      await api.editComment(token, comment.id, trimmed)
      onDone(true)
    })
  }

  return (
    <form className="cm-composer" onSubmit={onSubmit}>
      <label className="sr-only" htmlFor={`edit-${comment.id}`}>
        Edit comment
      </label>
      <textarea
        id={`edit-${comment.id}`}
        className="hm-textarea"
        rows={3}
        maxLength={api.LIMITS.comment}
        value={body}
        autoFocus
        onChange={(e) => setBody(e.target.value)}
      />
      <NoticeBox notice={notice} />
      <div className="cm-composer-foot">
        <small>
          {body.length}/{api.LIMITS.comment}
        </small>
        <button
          type="button"
          className="am-chip-btn"
          onClick={() => onDone(false)}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="hm-modal-submit cm-submit"
          disabled={busy || !trimmed}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}
