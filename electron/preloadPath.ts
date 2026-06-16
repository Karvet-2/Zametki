import fs from 'fs'
import path from 'path'

/** vite-plugin-electron outputs preload.js; older configs used .mjs */
export function getPreloadPath(dir: string): string {
  const candidates = ['preload.js', 'preload.mjs', 'preload.cjs']
  for (const file of candidates) {
    const full = path.join(dir, file)
    if (fs.existsSync(full)) return full
  }
  return path.join(dir, 'preload.js')
}
