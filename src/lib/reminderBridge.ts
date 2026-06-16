import type { ReminderPayload } from '../types'

type Handler = (payload: ReminderPayload) => void

let handler: Handler | null = null

export function registerReminderHandler(h: Handler) {
  handler = h
  return () => {
    if (handler === h) handler = null
  }
}

export function showInAppReminder(payload: ReminderPayload) {
  if (handler) {
    handler(payload)
    return true
  }
  return false
}
