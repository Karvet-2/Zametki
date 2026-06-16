import { useEffect, useRef } from 'react'
import type { AppData } from '../types'
import { api } from '../api'
import { collectDueReminders } from '../utils'

export function useReminders(
  data: AppData,
  onMarkReminded: (eventIds: string[]) => void
) {
  const checkingRef = useRef(false)

  useEffect(() => {
    const check = async () => {
      if (checkingRef.current) return
      checkingRef.current = true
      try {
        const due = collectDueReminders(data)
        if (due.length === 0) return

        const shownIds: string[] = []
        for (const payload of due) {
          const shown = await api.showReminder(payload)
          if (shown) shownIds.push(payload.eventId)
        }
        if (shownIds.length > 0) onMarkReminded(shownIds)
      } finally {
        checkingRef.current = false
      }
    }

    check()
    const id = setInterval(check, 30_000)
    return () => clearInterval(id)
  }, [data, onMarkReminded])
}
