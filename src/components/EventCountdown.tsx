import { useEffect, useState } from 'react'
import { formatEventCountdown, getEventCountdown } from '../utils'

interface Props {
  eventAt: string
  showCollapse?: boolean
  expanded?: boolean
  onToggleCollapse?: () => void
}

export function EventCountdown({ eventAt, showCollapse, expanded = true, onToggleCollapse }: Props) {
  const [, tick] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const countdown = getEventCountdown(eventAt)
  if (!countdown) return null

  if (showCollapse && !expanded) {
    return (
      <button type="button" className="event-countdown event-countdown--collapsed" onClick={onToggleCollapse}>
        Показать таймер
      </button>
    )
  }

  return (
    <div className="event-countdown">
      <span className="event-countdown-label">Осталось:</span>
      <span className="event-countdown-value">{formatEventCountdown(countdown)}</span>
      {showCollapse && onToggleCollapse && (
        <button type="button" className="event-countdown-hide" onClick={onToggleCollapse}>
          Свернуть
        </button>
      )}
    </div>
  )
}
