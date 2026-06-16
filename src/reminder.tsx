import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'
import { formatDateTime } from './utils'
import type { ReminderPayload, ReminderPosition } from './types'
import { playNotificationSound } from './lib/notificationSound'

function getParams(): ReminderPayload & {
  position: ReminderPosition
  playSound: boolean
} {
  const p = new URLSearchParams(window.location.search)
  return {
    eventId: p.get('eventId') ?? '',
    title: p.get('title') ?? 'Событие',
    description: p.get('description') ?? '',
    categoryName: p.get('categoryName') ?? '',
    subcategoryName: p.get('subcategoryName') ?? '',
    eventAt: p.get('eventAt') ?? '',
    position: (p.get('position') as ReminderPosition) || 'bottom-right',
    playSound: p.get('playSound') === '1',
  }
}

function ReminderApp() {
  const [payload, setPayload] = useState(getParams)

  useEffect(() => {
    document.body.classList.add('reminder-body')
    return () => document.body.classList.remove('reminder-body')
  }, [])

  useEffect(() => {
    const unsub = window.api?.onReminderUpdate?.((p) => {
      const next = p as ReminderPayload & {
        position?: ReminderPosition
        playSound?: boolean
      }
      setPayload((prev) => ({
        ...prev,
        ...next,
        position: next.position ?? prev.position,
        playSound: next.playSound ?? prev.playSound,
      }))
    })
    return () => unsub?.()
  }, [])

  useEffect(() => {
    if (payload.playSound) playNotificationSound()
  }, [payload.eventId, payload.playSound])

  const dismiss = () => {
    if (payload.eventId !== 'preview') {
      window.api?.dismissReminder(payload.eventId)
    }
    window.close()
  }

  return (
    <div className={`reminder-toast pos-${payload.position}`}>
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
            <h2 className="reminder-title">{payload.title}</h2>
            <p className="reminder-path">
              {payload.categoryName} → {payload.subcategoryName}
            </p>
          </div>
        </div>
        {payload.description && (
          <p className="reminder-desc">{payload.description}</p>
        )}
        <p className="reminder-time">
          Событие: {formatDateTime(payload.eventAt)}
        </p>
        <button type="button" className="reminder-btn" onClick={dismiss}>
          Понятно
        </button>
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ReminderApp />
  </React.StrictMode>
)
