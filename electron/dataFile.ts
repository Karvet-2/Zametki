import { app, dialog } from 'electron'
import fs from 'fs'
import path from 'path'

export interface AppSettings {
  reminderPosition: string
  reminderSoundEnabled?: boolean
  sidePanelEnabled?: boolean
  sidePanelExpanded?: boolean
  launchAtLogin?: boolean
}

export interface TaskLifetime {
  completedCount?: number
  overdueRemovedCount?: number
}

export interface AppData {
  categories: unknown[]
  settings?: AppSettings
  tasks?: unknown[]
  taskLifetime?: TaskLifetime
  boardCategories?: unknown[]
  boardToolPrefs?: unknown
}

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

function dataFile() {
  return path.join(app.getPath('userData'), 'zametki-data.json')
}

function backupFile() {
  return path.join(app.getPath('userData'), 'zametki-data.backup.json')
}

function backupDir() {
  return path.join(app.getPath('userData'), 'backups')
}

const MAX_STAMPED_BACKUPS = 10

function normalizeLoaded(raw: AppData): AppData {
  const life = raw.taskLifetime
  return {
    ...raw,
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    settings: { ...defaultSettings(), ...raw.settings },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    taskLifetime: {
      completedCount: Math.max(0, life?.completedCount ?? 0),
      overdueRemovedCount: Math.max(0, life?.overdueRemovedCount ?? 0),
      completionHistory: Array.isArray(life?.completionHistory)
        ? life.completionHistory.filter((iso) => typeof iso === 'string' && iso.length > 0)
        : [],
    },
  }
}

function tryLoadFile(filePath: string): AppData | null {
  try {
    if (!fs.existsSync(filePath)) return null
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as AppData
    return normalizeLoaded(raw)
  } catch {
    return null
  }
}

function pruneStampedBackups() {
  try {
    const dir = backupDir()
    if (!fs.existsSync(dir)) return
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith('zametki-') && f.endsWith('.json'))
      .map((name) => ({
        name,
        mtime: fs.statSync(path.join(dir, name)).mtimeMs,
      }))
      .sort((a, b) => b.mtime - a.mtime)
    for (const f of files.slice(MAX_STAMPED_BACKUPS)) {
      fs.unlinkSync(path.join(dir, f.name))
    }
  } catch {
    /* ignore */
  }
}

/** Копия текущего файла перед перезаписью */
export function snapshotBeforeSave() {
  const main = dataFile()
  const backup = backupFile()
  if (!fs.existsSync(main)) return
  fs.mkdirSync(path.dirname(backup), { recursive: true })
  fs.copyFileSync(main, backup)
  try {
    const dir = backupDir()
    fs.mkdirSync(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    fs.copyFileSync(main, path.join(dir, `zametki-${stamp}.json`))
    pruneStampedBackups()
  } catch {
    /* ignore */
  }
}

export function loadDataFile(): AppData {
  const main = tryLoadFile(dataFile())
  if (main) return main
  const backup = tryLoadFile(backupFile())
  if (backup) return backup
  return {
    categories: [],
    settings: defaultSettings(),
    tasks: [],
    taskLifetime: { completedCount: 0, overdueRemovedCount: 0, completionHistory: [] },
  }
}

export function saveDataFile(data: unknown) {
  snapshotBeforeSave()
  const main = dataFile()
  fs.mkdirSync(path.dirname(main), { recursive: true })
  fs.writeFileSync(main, JSON.stringify(data, null, 2), 'utf-8')
}

export function parseImportedJson(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as AppData
  if (!Array.isArray(o.categories)) return null
  return normalizeLoaded(o)
}

export function getStorageInfo() {
  return {
    dataFile: dataFile(),
    backupFile: backupFile(),
    backupDir: backupDir(),
    hasAutoBackup: fs.existsSync(backupFile()),
  }
}

export async function exportBackupDialog(): Promise<
  { ok: true; filePath: string } | { ok: false }
> {
  const data = loadDataFile()
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Сохранить резервную копию',
    defaultPath: `zametki-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (canceled || !filePath) return { ok: false }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
  return { ok: true, filePath }
}

export async function importBackupDialog(): Promise<
  { ok: true; data: AppData } | { ok: false; error?: string }
> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Восстановить из файла',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  })
  if (canceled || filePaths.length === 0) return { ok: false }
  try {
    const raw = JSON.parse(fs.readFileSync(filePaths[0], 'utf-8'))
    const parsed = parseImportedJson(raw)
    if (!parsed) return { ok: false, error: 'invalid' }
    saveDataFile(parsed)
    return { ok: true, data: parsed }
  } catch {
    return { ok: false, error: 'read' }
  }
}

export function restoreAutoBackupFile(): { ok: true; data: AppData } | { ok: false } {
  const backup = tryLoadFile(backupFile())
  if (!backup) return { ok: false }
  saveDataFile(backup)
  return { ok: true, data: backup }
}
