import type { AppData, QuestModalPayload, ReminderPayload } from './types'

export type StorageInfo = {
  dataFile: string
  backupFile: string
  backupDir: string
  hasAutoBackup: boolean
}

export type BackupExportResult = { ok: true; filePath: string } | { ok: false }

export type BackupImportResult =
  | { ok: true; data: AppData }
  | { ok: false; error?: string }

export interface ElectronAPI {
  loadData: () => Promise<AppData>
  saveData: (data: AppData) => Promise<boolean>
  showReminder: (payload: ReminderPayload) => Promise<boolean>
  dismissReminder: (eventId: string) => Promise<void>
  previewReminder?: () => Promise<void>
  onReminderUpdate?: (cb: (payload: ReminderPayload) => void) => () => void
  onDataChanged?: (cb: () => void) => () => void
  showMainApp?: () => Promise<void>
  getSidePanelExpanded?: () => Promise<boolean>
  setSidePanelExpanded?: (expanded: boolean) => Promise<void>
  showSidePanel?: () => Promise<void>
  hideSidePanel?: () => Promise<void>
  speakNeuralTts?: (text: string) => Promise<string | null>
  onSidePanelExpanded?: (cb: (expanded: boolean) => void) => () => void
  getStorageInfo?: () => Promise<StorageInfo>
  exportBackup?: () => Promise<BackupExportResult>
  importBackup?: () => Promise<BackupImportResult>
  restoreAutoBackup?: () => Promise<BackupImportResult>
  showQuestModal?: (payload: QuestModalPayload) => Promise<boolean>
  showQuestModals?: (payloads: QuestModalPayload[]) => Promise<boolean>
  dismissAllQuests?: () => Promise<number>
  getOpenQuestEventId?: () => Promise<string | null>
  completeQuestVoice?: () => Promise<boolean>
  dismissQuestVoice?: () => Promise<boolean>
  onQuestCompleteVoice?: (cb: () => void) => () => void
  onQuestDismissVoice?: (cb: () => void) => () => void
  dismissQuest?: (eventId: string) => Promise<void>
  previewQuestModal?: () => Promise<void>
  onQuestUpdate?: (cb: (payload: QuestModalPayload) => void) => () => void
  reportVoiceStatus?: (status: import('./types/voice').VoiceCommandsSnapshot) => void
  onVoiceStatus?: (
    cb: (status: import('./types/voice').VoiceCommandsSnapshot) => void
  ) => () => void
}

declare global {
  interface Window {
    api: ElectronAPI
  }
}
