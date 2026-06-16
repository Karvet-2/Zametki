import type { AppData, QuestModalPayload, ReminderPayload } from './types'
import { hasElectronApi } from './lib/electron'
import { showInAppReminder } from './lib/reminderBridge'
import { emptyData } from './utils'

const PREVIEW_PAYLOAD: ReminderPayload = {
  eventId: 'preview',
  title: 'Пример напоминания',
  description: 'Так будет выглядеть уведомление о событии',
  categoryName: 'Игра',
  subcategoryName: 'Лига легенд',
  eventAt: new Date().toISOString(),
}

const STORAGE_KEY = 'zametki-data'

function browserLoad(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as AppData
  } catch {
    /* ignore */
  }
  return emptyData()
}

function browserSave(data: AppData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export const api = {
  loadData: async (): Promise<AppData> => {
    if (window.api) return window.api.loadData()
    return browserLoad()
  },
  saveData: async (data: AppData): Promise<boolean> => {
    if (window.api) return window.api.saveData(data)
    browserSave(data)
    return true
  },
  showReminder: async (payload: ReminderPayload): Promise<boolean> => {
    if (hasElectronApi()) return window.api.showReminder(payload)
    return showInAppReminder(payload)
  },
  previewReminder: async (): Promise<void> => {
    if (window.api?.previewReminder) return window.api.previewReminder()
    showInAppReminder(PREVIEW_PAYLOAD)
  },
  showQuestModal: async (payload: QuestModalPayload): Promise<boolean> => {
    if (window.api?.showQuestModal) return window.api.showQuestModal(payload)
    return false
  },
  previewQuestModal: async (): Promise<void> => {
    if (window.api?.previewQuestModal) return window.api.previewQuestModal()
  },
  openNearestQuest: async (): Promise<boolean> => {
    const { getNearestUpcomingEvent, buildQuestPayloadFromHit, normalizeData } = await import(
      './utils'
    )
    const data = normalizeData(await api.loadData())
    const hit = getNearestUpcomingEvent(data)
    if (!hit) return false
    return api.showQuestModal(buildQuestPayloadFromHit(hit))
  },
  getStorageInfo: async () => {
    if (window.api?.getStorageInfo) return window.api.getStorageInfo()
    return null
  },
  exportBackup: async () => {
    if (window.api?.exportBackup) return window.api.exportBackup()
    const data = browserLoad()
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `zametki-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    return { ok: true as const, filePath: a.download }
  },
  importBackup: async () => {
    if (window.api?.importBackup) return window.api.importBackup()
    return { ok: false as const, error: 'electron-only' }
  },
  restoreAutoBackup: async () => {
    if (window.api?.restoreAutoBackup) return window.api.restoreAutoBackup()
    return { ok: false as const }
  },
}
