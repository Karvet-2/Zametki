export function isElectronRuntime(): boolean {
  return navigator.userAgent.includes('Electron')
}

export function hasElectronApi(): boolean {
  return typeof window.api !== 'undefined'
}
