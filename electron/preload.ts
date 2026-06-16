import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data: unknown) => ipcRenderer.invoke('data:save', data),
  showReminder: (payload: unknown) => ipcRenderer.invoke('reminder:show', payload),
  dismissReminder: (eventId: string) => ipcRenderer.invoke('reminder:dismiss', eventId),
  previewReminder: () => ipcRenderer.invoke('reminder:preview'),
  onReminderUpdate: (cb: (payload: unknown) => void) => {
    const handler = (_: unknown, payload: unknown) => cb(payload)
    ipcRenderer.on('reminder:update', handler)
    return () => ipcRenderer.removeListener('reminder:update', handler)
  },
  onDataChanged: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('data:changed', handler)
    return () => ipcRenderer.removeListener('data:changed', handler)
  },
  showMainApp: () => ipcRenderer.invoke('app:showMain'),
  getSidePanelExpanded: () => ipcRenderer.invoke('sidepanel:getExpanded'),
  setSidePanelExpanded: (expanded: boolean) =>
    ipcRenderer.invoke('sidepanel:setExpanded', expanded),
  showSidePanel: () => ipcRenderer.invoke('sidepanel:show'),
  hideSidePanel: () => ipcRenderer.invoke('sidepanel:hide'),
  speakNeuralTts: (text: string) => ipcRenderer.invoke('tts:speak', text),
  onSidePanelExpanded: (cb: (expanded: boolean) => void) => {
    const handler = (_: unknown, expanded: boolean) => cb(expanded)
    ipcRenderer.on('sidepanel:expanded', handler)
    return () => ipcRenderer.removeListener('sidepanel:expanded', handler)
  },
  getStorageInfo: () => ipcRenderer.invoke('data:getStorageInfo'),
  exportBackup: () => ipcRenderer.invoke('data:exportBackup'),
  importBackup: () => ipcRenderer.invoke('data:importBackup'),
  restoreAutoBackup: () => ipcRenderer.invoke('data:restoreAutoBackup'),
  showQuestModal: (payload: unknown) => ipcRenderer.invoke('quest:show', payload),
  showQuestModals: (payloads: unknown[]) => ipcRenderer.invoke('quest:show-batch', payloads),
  dismissAllQuests: () => ipcRenderer.invoke('quest:dismiss-all'),
  getOpenQuestEventId: () => ipcRenderer.invoke('quest:getOpenEventId'),
  completeQuestVoice: () => ipcRenderer.invoke('quest:complete-voice'),
  dismissQuestVoice: () => ipcRenderer.invoke('quest:dismiss-voice'),
  onQuestCompleteVoice: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('quest:complete-voice', handler)
    return () => ipcRenderer.removeListener('quest:complete-voice', handler)
  },
  onQuestDismissVoice: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('quest:dismiss-voice', handler)
    return () => ipcRenderer.removeListener('quest:dismiss-voice', handler)
  },
  dismissQuest: (eventId: string) => ipcRenderer.invoke('quest:dismiss', eventId),
  previewQuestModal: () => ipcRenderer.invoke('quest:preview'),
  onQuestUpdate: (cb: (payload: unknown) => void) => {
    const handler = (_: unknown, payload: unknown) => cb(payload)
    ipcRenderer.on('quest:update', handler)
    return () => ipcRenderer.removeListener('quest:update', handler)
  },
  reportVoiceStatus: (status: unknown) => ipcRenderer.send('voice:status', status),
  onVoiceStatus: (cb: (status: unknown) => void) => {
    const handler = (_: unknown, status: unknown) => cb(status)
    ipcRenderer.on('voice:status', handler)
    return () => ipcRenderer.removeListener('voice:status', handler)
  },
})
