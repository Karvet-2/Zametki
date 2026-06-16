import { useEffect, useState } from 'react'
import type { AppSettings, ReminderPayload } from '../types'
import { formatDateTime } from '../utils'
import { registerReminderHandler } from '../lib/reminderBridge'
import { playNotificationSound } from '../lib/notificationSound'

const POSITION_CLASS: Record<AppSettings['reminderPosition'], string> = {
  'bottom-right': 'in-app-toast--br',
  'bottom-left': 'in-app-toast--bl',
  'top-right': 'in-app-toast--tr',
  'top-left': 'in-app-toast--tl',
  center: 'in-app-toast--center',
}

interface Props {
  settings: AppSettings
}

export function InAppReminderToast({ settings }: Props) {
  const [toast, setToast] = useState<ReminderPayload | null>(null)

  useEffect(() => {
    return registerReminderHandler((payload) => {
      setToast(payload)
      if (settings.reminderSoundEnabled) playNotificationSound()
    })
  }, [settings.reminderSoundEnabled])

  if (!toast) return null

  const dismiss = () => setToast(null)
  const posClass = POSITION_CLASS[settings.reminderPosition]

  return (
    <div className={`in-app-toast-wrap ${posClass}`}>
      <div className="reminder-toast pos-bottom-right" style={{ height: 'auto', padding: 0 }}>
        <div className="reminder-toast-glow" />
        <div className="reminder-toast-inner">
          <button
            type="button"
            className="reminder-close"
            onClick={dismiss}
            aria-label="Закрыть"
          >
            ×
          </button>
          <div className="reminder-toast-header">
            <span className="reminder-icon">🔔</span>
            <div>
              <h2 className="reminder-title">{toast.title}</h2>
              <p className="reminder-path">
                {toast.categoryName} → {toast.subcategoryName}
              </p>
            </div>
          </div>
          {toast.description && (
            <p className="reminder-desc">{toast.description}</p>
          )}
          <p className="reminder-time">
            Событие: {formatDateTime(toast.eventAt)}
          </p>
          <button type="button" className="reminder-btn" onClick={dismiss}>
            Понятно
          </button>
        </div>
      </div>
    </div>
  )
}
