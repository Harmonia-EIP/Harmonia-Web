import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Settings } from 'lucide-react'
import { navigate, routes } from '../../lib/router'
import * as api from './api'
import { formatDateTime, notificationText, notificationTarget } from './format'
import { useCommunity } from './session'
import { ErrorState, Loading } from '../../ui/States'
import './community.css'

/** Intervalle de rafraîchissement de la pastille (pas de temps réel côté API). */
const POLL_MS = 45_000

/** Cloche de la barre de navigation : pastille + menu des dernières notifications. */
export default function NotificationBell() {
  const { token } = useCommunity()
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<api.Notification[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const refreshCount = useCallback(async () => {
    if (!token) return
    try {
      const { unread_count } = await api.getUnreadCount(token)
      setUnread(unread_count)
    } catch {
      /* pastille non critique : on réessaiera au prochain tour */
    }
  }, [token])

  // Pastille : au chargement, toutes les 45 s, et au retour sur l'onglet.
  useEffect(() => {
    if (!token) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshCount()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshCount()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshCount()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [token, refreshCount])

  const loadList = useCallback(async () => {
    if (!token) return
    setError(null)
    try {
      const page = await api.getNotifications(token, { page: 1 })
      setItems(page.items)
      setUnread(page.unread_count)
    } catch (e) {
      setError(e)
    }
  }, [token])

  // Fermeture au clic extérieur et à Échap
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!token) return null

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) void loadList()
  }

  const onItem = async (n: api.Notification) => {
    setOpen(false)
    if (!n.is_read) {
      setUnread((c) => Math.max(0, c - 1))
      setItems(
        (list) =>
          list?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) ??
          null,
      )
      try {
        await api.markNotificationRead(token, n.id)
      } catch {
        /* la navigation compte plus que l'accusé de lecture */
      }
    }
    navigate(notificationTarget(n))
  }

  const markAll = async () => {
    try {
      await api.markAllNotificationsRead(token)
      setUnread(0)
      setItems((list) => list?.map((x) => ({ ...x, is_read: true })) ?? null)
    } catch (e) {
      setError(e)
    }
  }

  return (
    <div className="cm-bell" ref={rootRef}>
      <button
        type="button"
        className="harmonia-guide-btn cm-bell-btn"
        aria-label={
          unread ? `Notifications, ${unread} unread` : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="true"
        onClick={toggle}
      >
        <Bell size={18} strokeWidth={2} />
        {unread > 0 && (
          <span className="cm-bell-dot" aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="cm-bell-menu" role="menu" aria-label="Notifications">
          <div className="cm-bell-head">
            <strong>Notifications</strong>
            <button
              type="button"
              className="cm-link-btn"
              onClick={markAll}
              disabled={unread === 0}
            >
              <CheckCheck size={14} strokeWidth={2} />
              Mark all as read
            </button>
          </div>

          {error ? (
            <ErrorState error={error} />
          ) : items === null ? (
            <Loading />
          ) : items.length === 0 ? (
            <p className="cm-bell-empty">No notifications yet.</p>
          ) : (
            <ul className="cm-bell-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    role="menuitem"
                    className={`cm-bell-item${n.is_read ? '' : ' is-unread'}`}
                    onClick={() => void onItem(n)}
                  >
                    <span>{notificationText(n)}</span>
                    <time>{formatDateTime(n.created_at)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <a
            className="cm-bell-foot"
            href={routes.notificationSettings}
            onClick={() => setOpen(false)}
          >
            <Settings size={14} strokeWidth={2} />
            Notification settings
          </a>
        </div>
      )}
    </div>
  )
}
