import type { ParsedVoiceCommand } from './voicePhrases'
import {
  buildQuestPayloadFromHit,
  findEventHitById,
  formatVoiceEventsStatus,
  formatVoiceTimeUntilHit,
  getNearestUpcomingEvent,
  getPinnedUpcomingEvent,
  getUpcomingEventAtOffset,
  getUpcomingEventHits,
  normalizeData,
  postponeEventInData,
  snoozeEventReminderInData,
} from '../utils'

const HOUR_MS = 3_600_000
const SNOOZE_MS = 30 * 60_000

export type VoiceFeedback = (message: string, speak?: boolean) => void

async function resolveTimeLeftHit() {
  const data = normalizeData(await window.api.loadData())
  const openId = await window.api.getOpenQuestEventId?.()
  if (openId && openId !== 'preview') {
    const openHit = findEventHitById(data, openId)
    if (openHit) return openHit
  }
  return getNearestUpcomingEvent(data)
}

async function resolveTargetEventId(): Promise<string | null> {
  const openId = await window.api.getOpenQuestEventId?.()
  if (openId && openId !== 'preview') return openId
  const data = normalizeData(await window.api.loadData())
  return getNearestUpcomingEvent(data)?.event.id ?? null
}

async function openQuestHit(
  hit: ReturnType<typeof getNearestUpcomingEvent>,
  feedback: VoiceFeedback,
  emptyMsg: string
) {
  if (!hit) {
    feedback(emptyMsg)
    return
  }
  await window.api.showQuestModal?.(buildQuestPayloadFromHit(hit))
}

async function refreshOpenQuest(eventId: string) {
  const data = normalizeData(await window.api.loadData())
  const hit = findEventHitById(data, eventId)
  if (hit) await window.api.showQuestModal?.(buildQuestPayloadFromHit(hit))
}

export async function runVoiceCommand(
  command: ParsedVoiceCommand,
  feedback: VoiceFeedback
): Promise<void> {
  switch (command.action) {
    case 'dismiss-quest': {
      const ok = await window.api.dismissQuestVoice?.()
      if (!ok) feedback('Нет открытого квеста')
      return
    }
    case 'dismiss-all-quests': {
      const n = (await window.api.dismissAllQuests?.()) ?? 0
      feedback(n ? `Закрыто окон: ${n}` : 'Нет открытых окон')
      return
    }
    case 'complete-quest': {
      const ok = await window.api.completeQuestVoice?.()
      if (!ok) feedback('Нет открытого квеста')
      return
    }
    case 'show-main-app': {
      await window.api.showMainApp?.()
      feedback('Приложение открыто')
      return
    }
    case 'show-side-panel': {
      await window.api.showSidePanel?.()
      feedback('Панель показана')
      return
    }
    case 'hide-side-panel': {
      await window.api.hideSidePanel?.()
      feedback('Панель скрыта')
      return
    }
    case 'voice-status': {
      const data = normalizeData(await window.api.loadData())
      feedback(formatVoiceEventsStatus(data), true)
      return
    }
    case 'quest-time-left': {
      const hit = await resolveTimeLeftHit()
      if (!hit) {
        feedback('Нет предстоящих событий')
        return
      }
      const msg = formatVoiceTimeUntilHit(hit)
      feedback(msg ?? 'Событие уже прошло', true)
      return
    }
    case 'postpone-hour': {
      const eventId = await resolveTargetEventId()
      if (!eventId) {
        feedback('Нет события для переноса')
        return
      }
      const raw = normalizeData(await window.api.loadData())
      const next = postponeEventInData(raw, eventId, HOUR_MS)
      await window.api.saveData(next)
      await refreshOpenQuest(eventId)
      feedback('Событие перенесено на час', true)
      return
    }
    case 'snooze-reminder': {
      const eventId = await resolveTargetEventId()
      if (!eventId) {
        feedback('Нет события для напоминания')
        return
      }
      const raw = normalizeData(await window.api.loadData())
      const next = snoozeEventReminderInData(raw, eventId, SNOOZE_MS)
      await window.api.saveData(next)
      await refreshOpenQuest(eventId)
      feedback('Напомню через 30 минут', true)
      return
    }
    case 'open-count': {
      const want = command.count ?? 1
      const data = normalizeData(await window.api.loadData())
      const hits = getUpcomingEventHits(data).slice(0, want)
      if (!hits.length) {
        feedback('Нет предстоящих событий')
        return
      }
      const payloads = hits.map((h) => buildQuestPayloadFromHit(h))
      await window.api.showQuestModals?.(payloads)
      feedback(`Открыто ${hits.length} ${hits.length === 1 ? 'событие' : 'события'}`)
      return
    }
    case 'open-pinned': {
      const data = normalizeData(await window.api.loadData())
      await openQuestHit(getPinnedUpcomingEvent(data), feedback, 'Нет закреплённых событий')
      return
    }
    case 'open-next': {
      const data = normalizeData(await window.api.loadData())
      const anchor = await window.api.getOpenQuestEventId?.()
      const hit = getUpcomingEventAtOffset(data, 1, anchor)
      await openQuestHit(hit, feedback, anchor ? 'Это последнее событие' : 'Нет следующего события')
      return
    }
    case 'open-prev': {
      const data = normalizeData(await window.api.loadData())
      const anchor = await window.api.getOpenQuestEventId?.()
      const hit = getUpcomingEventAtOffset(data, -1, anchor)
      await openQuestHit(
        hit,
        feedback,
        anchor ? 'Это первое событие' : 'Сначала откройте квест'
      )
      return
    }
    case 'open-nearest': {
      const data = normalizeData(await window.api.loadData())
      await openQuestHit(getNearestUpcomingEvent(data), feedback, 'Нет предстоящих событий')
      return
    }
  }
}
