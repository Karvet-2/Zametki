import { app } from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'

/**
 * Меньше повторяющихся ERROR в консоли (cache_util, disk_cache, chunked_data_pipe).
 * Вызывать до app.whenReady().
 */
export function applyChromiumQuietFlags(): void {
  const cacheDir = path.join(os.tmpdir(), 'zametki-chromium-cache')
  try {
    fs.mkdirSync(cacheDir, { recursive: true })
  } catch {
    /* ignore */
  }

  app.commandLine.appendSwitch('disk-cache-dir', cacheDir)
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
  app.commandLine.appendSwitch('disable-logging')
  /** 0=INFO, 1=WARNING, 2=ERROR, 3=FATAL — в терминал почти ничего не сыпется */
  app.commandLine.appendSwitch('log-level', '3')
}
