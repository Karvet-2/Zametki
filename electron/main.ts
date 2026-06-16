import { app, BrowserWindow, ipcMain, screen, session } from 'electron'

import path from 'path'

import fs from 'fs'

import { applyChromiumQuietFlags } from './chromiumFlags'
import { getPreloadPath } from './preloadPath'
import { synthesizeNeuralSpeech } from './neuralTts'

applyChromiumQuietFlags()

import {
  exportBackupDialog,
  getStorageInfo,
  importBackupDialog,
  loadDataFile,
  restoreAutoBackupFile,
  saveDataFile,
} from './dataFile'



type ReminderPosition =

  | 'bottom-right'

  | 'bottom-left'

  | 'top-right'

  | 'top-left'

  | 'center'



type OverlayPosition =

  | ReminderPosition

  | 'center-left'

  | 'center-right'

  | 'top-center'

  | 'bottom-center'



interface AppSettings {

  reminderPosition: ReminderPosition

  reminderSoundEnabled?: boolean

  sidePanelEnabled?: boolean

  sidePanelExpanded?: boolean

  launchAtLogin?: boolean

  voiceCommandsEnabled?: boolean

  voiceTtsVoice?: 'svetlana' | 'dmitry'

  questWindowBounds?: { x: number; y: number }

  questOverlayPosition?: OverlayPosition

}



interface AppData {
  categories: unknown[]
  settings?: AppSettings
  tasks?: unknown[]
}



const TOAST_WIDTH = 400

const TOAST_HEIGHT = 172

const TOAST_MARGIN = 20

const QUEST_WIDTH = 448

const QUEST_HEIGHT = 536

const QUEST_MARGIN = 16

const VOICE_LISTENER_WIDTH = 420

const VOICE_LISTENER_HEIGHT = 44

const VOICE_LISTENER_MARGIN = 12

/** Окно = размер кнопки, без «квадратных» углов вокруг круга */
const SIDE_PANEL_FLOAT_SIZE = 52
const SIDE_PANEL_EDGE_MARGIN = 14
const SIDE_PANEL_EXPANDED_WIDTH = 300



const defaultSettings = (): Required<

  Pick<
    AppSettings,
    | 'reminderPosition'
    | 'reminderSoundEnabled'
    | 'sidePanelEnabled'
    | 'sidePanelExpanded'
    | 'launchAtLogin'
  >

> => ({

  reminderPosition: 'bottom-right',

  reminderSoundEnabled: true,

  sidePanelEnabled: false,

  sidePanelExpanded: false,

  launchAtLogin: false,

})



let mainWindow: BrowserWindow | null = null

let reminderWindow: BrowserWindow | null = null

let questWindows = new Map<string, BrowserWindow>()

let focusedQuestEventId: string | null = null
let lastOpenedQuestEventId: string | null = null

let voiceListenerWindow: BrowserWindow | null = null

let sidePanelWindow: BrowserWindow | null = null

let questMoveSaveTimer: ReturnType<typeof setTimeout> | null = null

const shownReminders = new Set<string>()



function loadData(): AppData {

  return loadDataFile() as AppData

}



function saveData(data: unknown) {

  const incoming = data as AppData

  const previous = loadData()

  const prevSettings = { ...defaultSettings(), ...previous.settings }

  const nextSettings = {

    ...defaultSettings(),

    ...incoming.settings,

    sidePanelExpanded:

      prevSettings.sidePanelExpanded ?? defaultSettings().sidePanelExpanded,

  }

  const payload: AppData = { ...incoming, settings: nextSettings }

  saveDataFile(payload)

  if (prevSettings.sidePanelEnabled !== nextSettings.sidePanelEnabled) {

    applySidePanelState()

  }

  if (prevSettings.voiceCommandsEnabled !== nextSettings.voiceCommandsEnabled) {

    applyVoiceListenerState()

  }

  applyLaunchAtLoginFromData(payload)

  broadcastDataChanged()

}



function applyLaunchAtLoginFromData(data: AppData) {

  const enabled = Boolean(

    { ...defaultSettings(), ...data.settings }.launchAtLogin

  )

  applyLaunchAtLogin(enabled)

}



function applyLaunchAtLogin(enabled: boolean) {

  if (!app.isPackaged) return

  app.setLoginItemSettings({

    openAtLogin: enabled,

    path: process.execPath,

    args: [],

  })

}



function broadcastDataChanged() {

  BrowserWindow.getAllWindows().forEach((win) => {

    if (!win.isDestroyed()) {

      win.webContents.send('data:changed')

    }

  })

}



function getToastBounds(position: ReminderPosition) {

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea



  const places: Record<ReminderPosition, { x: number; y: number }> = {

    'bottom-right': {

      x: wx + width - TOAST_WIDTH - TOAST_MARGIN,

      y: wy + height - TOAST_HEIGHT - TOAST_MARGIN,

    },

    'bottom-left': {

      x: wx + TOAST_MARGIN,

      y: wy + height - TOAST_HEIGHT - TOAST_MARGIN,

    },

    'top-right': {

      x: wx + width - TOAST_WIDTH - TOAST_MARGIN,

      y: wy + TOAST_MARGIN,

    },

    'top-left': {

      x: wx + TOAST_MARGIN,

      y: wy + TOAST_MARGIN,

    },

    center: {

      x: wx + Math.round((width - TOAST_WIDTH) / 2),

      y: wy + Math.round((height - TOAST_HEIGHT) / 2),

    },

  }



  const { x, y } = places[position] ?? places['bottom-right']

  return { x, y, width: TOAST_WIDTH, height: TOAST_HEIGHT }

}



function getQuestPresetBounds(position: OverlayPosition) {

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea

  const places: Record<OverlayPosition, { x: number; y: number }> = {

    'bottom-right': {

      x: wx + width - QUEST_WIDTH - QUEST_MARGIN,

      y: wy + height - QUEST_HEIGHT - QUEST_MARGIN,

    },

    'bottom-left': {

      x: wx + QUEST_MARGIN,

      y: wy + height - QUEST_HEIGHT - QUEST_MARGIN,

    },

    'top-right': {

      x: wx + width - QUEST_WIDTH - QUEST_MARGIN,

      y: wy + QUEST_MARGIN,

    },

    'top-left': {

      x: wx + QUEST_MARGIN,

      y: wy + QUEST_MARGIN,

    },

    center: {

      x: wx + Math.round((width - QUEST_WIDTH) / 2),

      y: wy + Math.round((height - QUEST_HEIGHT) / 2),

    },

    'center-left': {

      x: wx + QUEST_MARGIN,

      y: wy + Math.round((height - QUEST_HEIGHT) / 2),

    },

    'center-right': {

      x: wx + width - QUEST_WIDTH - QUEST_MARGIN,

      y: wy + Math.round((height - QUEST_HEIGHT) / 2),

    },

    'top-center': {

      x: wx + Math.round((width - QUEST_WIDTH) / 2),

      y: wy + QUEST_MARGIN,

    },

    'bottom-center': {

      x: wx + Math.round((width - QUEST_WIDTH) / 2),

      y: wy + height - QUEST_HEIGHT - QUEST_MARGIN,

    },

  }

  const { x, y } = places[position] ?? places.center

  return { x, y, width: QUEST_WIDTH, height: QUEST_HEIGHT }

}



function getQuestBounds() {

  const settings = loadData().settings ?? defaultSettings()

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea

  const saved = (settings as AppSettings).questWindowBounds

  let x: number

  let y: number

  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {

    x = saved.x

    y = saved.y

  } else if ((settings as AppSettings).questOverlayPosition) {

    const preset = getQuestPresetBounds(

      (settings as AppSettings).questOverlayPosition as OverlayPosition

    )

    x = preset.x

    y = preset.y

  } else {

    x = wx + Math.round((width - QUEST_WIDTH) / 2)

    y = wy + Math.round((height - QUEST_HEIGHT) / 2)

  }

  x = Math.max(wx, Math.min(x, wx + width - QUEST_WIDTH))

  y = Math.max(wy, Math.min(y, wy + height - QUEST_HEIGHT))

  return { x, y, width: QUEST_WIDTH, height: QUEST_HEIGHT }

}



const QUEST_CASCADE_STEP = 32



function getQuestBoundsForIndex(index: number) {

  const base = getQuestBounds()

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea

  let x = base.x + QUEST_CASCADE_STEP * index

  let y = base.y + QUEST_CASCADE_STEP * index

  x = Math.max(wx, Math.min(x, wx + width - QUEST_WIDTH))

  y = Math.max(wy, Math.min(y, wy + height - QUEST_HEIGHT))

  return { x, y, width: QUEST_WIDTH, height: QUEST_HEIGHT }

}



function removeQuestWindow(eventId: string) {

  questWindows.delete(eventId)

  if (focusedQuestEventId !== eventId) return

  focusedQuestEventId = null

  for (const id of questWindows.keys()) {

    focusedQuestEventId = id

    break

  }

}



function getFocusedQuestWindow(): BrowserWindow | null {

  if (focusedQuestEventId) {

    const win = questWindows.get(focusedQuestEventId)

    if (win && !win.isDestroyed()) return win

  }

  for (const win of questWindows.values()) {

    if (!win.isDestroyed()) return win

  }

  return null

}



function getFocusedQuestEventId(): string | null {

  const win = getFocusedQuestWindow()

  if (!win) return null

  for (const [eventId, w] of questWindows) {

    if (w === win) return eventId

  }

  if (focusedQuestEventId && questWindows.has(focusedQuestEventId)) {
    return focusedQuestEventId
  }

  if (lastOpenedQuestEventId && questWindows.has(lastOpenedQuestEventId)) {
    return lastOpenedQuestEventId
  }

  return null

}



function persistQuestWindowPosition(x: number, y: number) {

  const data = loadData()

  const settings = {

    ...(data.settings ?? defaultSettings()),

    questWindowBounds: { x, y },

  }

  saveDataFile({ ...data, settings })

}



function attachQuestWindowMoveTracking(win: BrowserWindow) {

  win.on('move', () => {

    if (questMoveSaveTimer) clearTimeout(questMoveSaveTimer)

    questMoveSaveTimer = setTimeout(() => {

      if (win.isDestroyed()) return

      const [x, y] = win.getPosition()

      persistQuestWindowPosition(x, y)

    }, 350)

  })

}



function getVoiceListenerBounds() {

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea

  return {

    x: wx + VOICE_LISTENER_MARGIN,

    y: wy + height - VOICE_LISTENER_HEIGHT - VOICE_LISTENER_MARGIN,

    width: VOICE_LISTENER_WIDTH,

    height: VOICE_LISTENER_HEIGHT,

  }

}



function getSidePanelBounds(expanded: boolean) {

  const display = screen.getPrimaryDisplay()

  const { width, height } = display.workAreaSize

  const { x: wx, y: wy } = display.workArea

  if (!expanded) {

    return {

      x: wx + width - SIDE_PANEL_FLOAT_SIZE - SIDE_PANEL_EDGE_MARGIN,

      y: wy + Math.round((height - SIDE_PANEL_FLOAT_SIZE) / 2),

      width: SIDE_PANEL_FLOAT_SIZE,

      height: SIDE_PANEL_FLOAT_SIZE,

    }

  }

  return {

    x: wx + width - SIDE_PANEL_EXPANDED_WIDTH,

    y: wy,

    width: SIDE_PANEL_EXPANDED_WIDTH,

    height,

  }

}

function applySidePanelChrome(win: BrowserWindow, expanded: boolean) {

  // Прозрачность задаётся только при создании окна (transparent: true), не через API

  // Поверх обычных окон и многих игр (exclusive fullscreen может перекрывать всё)
  win.setAlwaysOnTop(true, 'screen-saver')

  win.setHasShadow(expanded)

  if (expanded) {

    win.setBackgroundColor('#1a1d27')

  } else {

    win.setBackgroundColor('#00000000')

    if (process.platform === 'win32' && 'setBackgroundMaterial' in win) {

      ;(win as BrowserWindow & { setBackgroundMaterial: (m: string) => void }).setBackgroundMaterial(

        'none'

      )

    }

  }

}

function isSidePanelExpanded(): boolean {

  const settings = loadData().settings ?? defaultSettings()

  return settings.sidePanelExpanded === true

}

function setSidePanelExpanded(expanded: boolean) {

  const data = loadData()

  saveDataFile({

    ...data,

    settings: { ...defaultSettings(), ...data.settings, sidePanelExpanded: expanded },

  })

  if (sidePanelWindow && !sidePanelWindow.isDestroyed()) {

    sidePanelWindow.setBounds(getSidePanelBounds(expanded))

    applySidePanelChrome(sidePanelWindow, expanded)

    sidePanelWindow.webContents.send('sidepanel:expanded', expanded)

  }

  broadcastDataChanged()

}



function showSidePanelWindow() {

  const data = loadData()

  const settings = { ...defaultSettings(), ...data.settings }

  saveDataFile({

    ...data,

    settings: { ...settings, sidePanelEnabled: true, sidePanelExpanded: true },

  })

  applySidePanelState()

  if (sidePanelWindow && !sidePanelWindow.isDestroyed()) {

    sidePanelWindow.setBounds(getSidePanelBounds(true))

    applySidePanelChrome(sidePanelWindow, true)

    sidePanelWindow.webContents.send('sidepanel:expanded', true)

    sidePanelWindow.showInactive()

  }

  broadcastDataChanged()

}



function createMainWindow() {

  mainWindow = new BrowserWindow({

    width: 1100,

    height: 700,

    minWidth: 800,

    minHeight: 500,

    title: 'Zametki',

    webPreferences: {

      preload: getPreloadPath(__dirname),

      contextIsolation: true,

      nodeIntegration: false,

      backgroundThrottling: false,

    },

  })



  if (process.env.VITE_DEV_SERVER_URL) {

    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)

  } else {

    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))

  }



  mainWindow.on('close', (e) => {

    const settings = loadData().settings ?? defaultSettings()

    if (settings.sidePanelEnabled && sidePanelWindow && !sidePanelWindow.isDestroyed()) {

      e.preventDefault()

      mainWindow?.hide()

    }

  })



  mainWindow.on('closed', () => {

    mainWindow = null

  })

}



function showMainWindow() {

  if (!mainWindow || mainWindow.isDestroyed()) {

    createMainWindow()

    return

  }

  if (mainWindow.isMinimized()) mainWindow.restore()

  mainWindow.show()

  mainWindow.focus()

}



function destroySidePanel() {

  if (sidePanelWindow && !sidePanelWindow.isDestroyed()) {

    sidePanelWindow.close()

  }

  sidePanelWindow = null

}



function createSidePanelWindow() {

  const expanded = isSidePanelExpanded()

  if (sidePanelWindow && !sidePanelWindow.isDestroyed()) {

    sidePanelWindow.setBounds(getSidePanelBounds(expanded))

    applySidePanelChrome(sidePanelWindow, expanded)

    return

  }



  sidePanelWindow = new BrowserWindow({

    ...getSidePanelBounds(expanded),

    frame: false,

    transparent: true,

    resizable: false,

    alwaysOnTop: true,

    skipTaskbar: true,

    focusable: true,

    hasShadow: expanded,

    thickFrame: false,

    show: false,

    backgroundColor: expanded ? '#1a1d27' : '#00000000',

    title: 'Zametki — панель',

    webPreferences: {

      preload: getPreloadPath(__dirname),

      contextIsolation: true,

      nodeIntegration: false,

    },

  })

  applySidePanelChrome(sidePanelWindow, expanded)



  if (process.env.VITE_DEV_SERVER_URL) {

    sidePanelWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}sidebar.html`)

  } else {

    sidePanelWindow.loadFile(path.join(__dirname, '../dist/sidebar.html'))

  }



  sidePanelWindow.once('ready-to-show', () => {

    sidePanelWindow?.showInactive()

  })



  sidePanelWindow.on('closed', () => {

    sidePanelWindow = null

  })

}



function applySidePanelState() {

  const settings = loadData().settings ?? defaultSettings()

  if (settings.sidePanelEnabled) {

    createSidePanelWindow()

  } else {

    destroySidePanel()

  }

}



function createReminderWindow(payload: {

  eventId: string

  title: string

  description: string

  categoryName: string

  subcategoryName: string

  eventAt: string

}) {

  const settings = loadData().settings ?? defaultSettings()

  const bounds = getToastBounds(settings.reminderPosition)

  const playSound = settings.reminderSoundEnabled !== false ? '1' : '0'



  if (reminderWindow) {

    reminderWindow.setBounds(bounds)

    reminderWindow.show()

    reminderWindow.webContents.send('reminder:update', {

      ...payload,

      position: settings.reminderPosition,

      playSound: settings.reminderSoundEnabled !== false,

    })

    return

  }



  reminderWindow = new BrowserWindow({

    ...bounds,

    frame: false,

    transparent: true,

    resizable: false,

    alwaysOnTop: true,

    skipTaskbar: true,

    focusable: true,

    hasShadow: true,

    thickFrame: false,

    show: false,

    webPreferences: {

      preload: getPreloadPath(__dirname),

      contextIsolation: true,

      nodeIntegration: false,

    },

  })



  const params = new URLSearchParams({

    eventId: payload.eventId,

    title: payload.title,

    description: payload.description,

    categoryName: payload.categoryName,

    subcategoryName: payload.subcategoryName,

    eventAt: payload.eventAt,

    position: settings.reminderPosition,

    playSound,

  })



  if (process.env.VITE_DEV_SERVER_URL) {

    reminderWindow.loadURL(

      `${process.env.VITE_DEV_SERVER_URL}reminder.html?${params.toString()}`

    )

  } else {

    reminderWindow.loadFile(path.join(__dirname, '../dist/reminder.html'), {

      query: Object.fromEntries(params),

    })

  }



  reminderWindow.once('ready-to-show', () => {

    reminderWindow?.show()

  })



  reminderWindow.on('closed', () => {

    reminderWindow = null

  })

}



type QuestWindowPayload = {

  eventId: string

  title: string

  description: string

  categoryName: string

  subcategoryName: string

  eventAt: string

  headerTitle?: string

  subtitle?: string

  goalLabel?: string

  tasks?: unknown[]

}



function createQuestWindow(payload: QuestWindowPayload, cascadeIndex = 0) {

  const existing = questWindows.get(payload.eventId)

  if (existing && !existing.isDestroyed()) {

    existing.webContents.send('quest:update', payload)

    existing.showInactive()

    focusedQuestEventId = payload.eventId
    lastOpenedQuestEventId = payload.eventId

    return

  }

  const bounds = getQuestBoundsForIndex(cascadeIndex)

  const questParams: Record<string, string> = {

    eventId: payload.eventId,

    title: payload.title,

    description: payload.description,

    categoryName: payload.categoryName,

    subcategoryName: payload.subcategoryName,

    eventAt: payload.eventAt,

    headerTitle: payload.headerTitle ?? 'QUEST INFO',

    subtitle: payload.subtitle ?? '',

    goalLabel: payload.goalLabel ?? 'ДЕТАЛИ',

    tasks: encodeURIComponent(JSON.stringify(payload.tasks ?? [])),

  }

  const win = new BrowserWindow({

    ...bounds,

    frame: false,

    transparent: true,

    resizable: false,

    alwaysOnTop: true,

    skipTaskbar: true,

    focusable: true,

    hasShadow: true,

    thickFrame: false,

    show: false,

    webPreferences: {

      preload: getPreloadPath(__dirname),

      contextIsolation: true,

      nodeIntegration: false,

    },

  })

  questWindows.set(payload.eventId, win)

  focusedQuestEventId = payload.eventId
  lastOpenedQuestEventId = payload.eventId

  win.setAlwaysOnTop(true, 'screen-saver')

  attachQuestWindowMoveTracking(win)

  if (process.env.VITE_DEV_SERVER_URL) {

    win.loadURL(

      `${process.env.VITE_DEV_SERVER_URL}quest-modal.html?${new URLSearchParams(questParams).toString()}`

    )

  } else {

    win.loadFile(path.join(__dirname, '../dist/quest-modal.html'), {

      query: questParams,

    })

  }

  win.once('ready-to-show', () => {

    if (!win.isDestroyed()) win.showInactive()

  })

  win.on('focus', () => {

    focusedQuestEventId = payload.eventId
    lastOpenedQuestEventId = payload.eventId

  })

  win.on('closed', () => {

    removeQuestWindow(payload.eventId)

  })

}



function createQuestWindowsBatch(payloads: QuestWindowPayload[]) {

  payloads.forEach((payload, index) => createQuestWindow(payload, index))

}



function destroyVoiceListener() {

  if (voiceListenerWindow && !voiceListenerWindow.isDestroyed()) {

    voiceListenerWindow.close()

  }

  voiceListenerWindow = null

}



function createVoiceListenerWindow() {

  if (voiceListenerWindow) return



  const bounds = getVoiceListenerBounds()



  voiceListenerWindow = new BrowserWindow({

    ...bounds,

    frame: false,

    transparent: true,

    resizable: false,

    alwaysOnTop: true,

    skipTaskbar: true,

    focusable: false,

    hasShadow: false,

    thickFrame: false,

    show: false,

    backgroundColor: '#00000000',

    webPreferences: {

      preload: getPreloadPath(__dirname),

      contextIsolation: true,

      nodeIntegration: false,

      backgroundThrottling: false,

    },

  })



  voiceListenerWindow.setAlwaysOnTop(true, 'screen-saver')



  if (process.env.VITE_DEV_SERVER_URL) {

    voiceListenerWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}voice-listener.html`)

  } else {

    voiceListenerWindow.loadFile(path.join(__dirname, '../dist/voice-listener.html'))

  }



  const showVoiceListener = () => {

    voiceListenerWindow?.showInactive()

  }



  voiceListenerWindow.once('ready-to-show', showVoiceListener)

  voiceListenerWindow.webContents.once('did-finish-load', showVoiceListener)



  voiceListenerWindow.on('closed', () => {

    voiceListenerWindow = null

  })

}



function applyVoiceListenerState() {

  const settings = loadData().settings ?? defaultSettings()

  if ((settings as AppSettings).voiceCommandsEnabled) {

    createVoiceListenerWindow()

  } else {

    destroyVoiceListener()

  }

}



function setupMicrophonePermissions() {

  const allow = new Set(['media', 'microphone', 'audioCapture'])

  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {

    callback(allow.has(permission))

  })

  session.defaultSession.setPermissionCheckHandler((_wc, permission) => allow.has(permission))

  session.defaultSession.setDevicePermissionHandler((details) => {

    return details.deviceType === 'audio' || details.deviceType === 'video'

  })

}



app.whenReady().then(() => {

  app.setName('Zametki')

  setupMicrophonePermissions()

  applyLaunchAtLoginFromData(loadData())

  createMainWindow()

  applySidePanelState()

  applyVoiceListenerState()



  app.on('activate', () => {

    if (BrowserWindow.getAllWindows().length === 0) {

      createMainWindow()

      applySidePanelState()

      applyVoiceListenerState()

    } else {

      showMainWindow()

    }

  })

})



app.on('window-all-closed', () => {

  if (sidePanelWindow && !sidePanelWindow.isDestroyed()) return

  if (voiceListenerWindow && !voiceListenerWindow.isDestroyed()) return

  if (process.platform !== 'darwin') app.quit()

})



ipcMain.handle('data:load', () => loadData())

ipcMain.handle('data:save', (_e, data: unknown) => {

  saveData(data)

  return true

})



ipcMain.handle('data:getStorageInfo', () => getStorageInfo())



ipcMain.handle('data:exportBackup', () => exportBackupDialog())



ipcMain.handle('data:importBackup', () => importBackupDialog())



ipcMain.handle('data:restoreAutoBackup', () => restoreAutoBackupFile())



ipcMain.handle('app:showMain', () => {

  showMainWindow()

})



ipcMain.handle('sidepanel:getExpanded', () => isSidePanelExpanded())



ipcMain.handle('sidepanel:setExpanded', (_e, expanded: boolean) => {

  setSidePanelExpanded(Boolean(expanded))

})



ipcMain.handle('sidepanel:show', () => {

  showSidePanelWindow()

})



ipcMain.handle('sidepanel:hide', () => {

  setSidePanelExpanded(false)

})



ipcMain.handle('reminder:show', (_e, payload) => {

  if (shownReminders.has(payload.eventId)) return false

  shownReminders.add(payload.eventId)

  createReminderWindow(payload)

  return true

})



ipcMain.handle('reminder:dismiss', (_e, eventId: string) => {

  shownReminders.delete(eventId)

  if (reminderWindow) {

    reminderWindow.close()

    reminderWindow = null

  }

})



ipcMain.handle('reminder:preview', () => {

  createReminderWindow({

    eventId: 'preview',

    title: 'Пример напоминания',

    description: 'Так будет выглядеть уведомление о событии',

    categoryName: 'Игра',

    subcategoryName: 'Лига легенд',

    eventAt: new Date().toISOString(),

  })

})



ipcMain.handle('quest:show', (_e, payload: QuestWindowPayload) => {

  createQuestWindow(payload, 0)

  return true

})



ipcMain.handle('quest:show-batch', (_e, payloads: QuestWindowPayload[]) => {

  if (!Array.isArray(payloads) || !payloads.length) return false

  createQuestWindowsBatch(payloads)

  return true

})



ipcMain.handle('quest:getOpenEventId', () => getFocusedQuestEventId())



ipcMain.handle('tts:speak', async (_e, text: unknown) => {

  const trimmed = String(text ?? '').trim()

  if (!trimmed) return null

  const data = loadData()

  const voiceName =

    data.settings?.voiceTtsVoice === 'dmitry'

      ? 'ru-RU-DmitryNeural'

      : 'ru-RU-SvetlanaNeural'

  try {

    const buf = await synthesizeNeuralSpeech(trimmed, voiceName)

    return buf.length ? buf.toString('base64') : null

  } catch (err) {

    console.error('[neural-tts]', err)

    return null

  }

})

ipcMain.on('voice:status', (_e, status: unknown) => {

  if (mainWindow && !mainWindow.isDestroyed()) {

    mainWindow.webContents.send('voice:status', status)

  }

})



ipcMain.handle('quest:dismiss-voice', () => {

  const win = getFocusedQuestWindow()

  if (!win) return false

  win.webContents.send('quest:dismiss-voice')

  return true

})



ipcMain.handle('quest:complete-voice', () => {

  const win = getFocusedQuestWindow()

  if (!win) return false

  win.webContents.send('quest:complete-voice')

  return true

})



ipcMain.handle('quest:dismiss-all', () => {

  let n = 0

  for (const win of questWindows.values()) {

    if (!win.isDestroyed()) {

      n++

      win.webContents.send('quest:dismiss-voice')

    }

  }

  return n

})



ipcMain.handle('quest:dismiss', (_e, eventId: string) => {

  const win = questWindows.get(eventId)

  if (win && !win.isDestroyed()) win.close()

})



ipcMain.handle('quest:preview', () => {

  createQuestWindow({

    eventId: 'preview',

    title: 'Собрание гильдии',

    description: 'Подготовить расходники',

    categoryName: 'Игра',

    subcategoryName: 'Рейд',

    eventAt: new Date(Date.now() + 3600_000).toISOString(),

    headerTitle: 'QUEST INFO',

    subtitle: '[Ближайшее событие: Собрание гильдии]',

    goalLabel: 'ДЕТАЛИ',

    tasks: [

      { id: 'when', label: 'Когда', progress: '—' },

      { id: 'countdown', label: 'Осталось', progress: '1 ч.' },

    ],

  })

})


