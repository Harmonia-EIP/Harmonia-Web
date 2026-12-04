import { useState } from 'react'
import * as api from '../api'
import { errorMessage } from '../../../lib/errors'
import { NOTIFICATION_TYPE_LABELS } from '../format'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { ErrorState, Loading } from '../../../ui/States'
import { useResource } from '../../../hooks/useResource'
import '../community.css'

const TYPES = Object.keys(NOTIFICATION_TYPE_LABELS) as api.NotificationType[]

/** Préférences de notifications (F34) : un interrupteur par type. */
export default function NotificationSettingsPage() {
  const { token, toast } = useCommunity()
  const res = useResource(
    token ? () => api.getNotificationPreferences(token) : null,
    `${token}`,
  )
  const [saving, setSaving] = useState<api.NotificationType | null>(null)

  const toggle = async (type: api.NotificationType, value: boolean) => {
    setSaving(type)
    try {
      const prefs = await api.updateNotificationPreferences(token, {
        [type]: value,
      })
      res.setData(prefs)
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    } finally {
      setSaving(null)
    }
  }

  return (
    <Frame active={null}>
      <PageHead
        title="Notifications"
        lead="Choose what you want to be notified about. The bell refreshes every minute or so."
      />
      {!token ? (
        <SignInGate what="your notification settings" />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : (
        <ul className="cm-prefs">
          {TYPES.map((type) => {
            const on = res.data?.[type] ?? true
            return (
              <li key={type}>
                <label className="cm-switch">
                  <span>{NOTIFICATION_TYPE_LABELS[type]}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={on}
                    aria-checked={on}
                    disabled={saving === type}
                    onChange={(e) => void toggle(type, e.target.checked)}
                  />
                  <i aria-hidden="true" />
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </Frame>
  )
}
