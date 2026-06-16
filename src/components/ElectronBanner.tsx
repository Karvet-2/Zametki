import { useEffect, useState } from 'react'
import { hasElectronApi, isElectronRuntime } from '../lib/electron'

type Mode = 'ok' | 'browser' | 'broken'

export function ElectronBanner() {
  const [mode, setMode] = useState<Mode>('ok')

  useEffect(() => {
    const check = () => {
      if (hasElectronApi()) setMode('ok')
      else if (isElectronRuntime()) setMode('broken')
      else setMode('browser')
    }
    check()
    const t = setTimeout(check, 400)
    return () => clearTimeout(t)
  }, [])

  if (mode === 'ok') return null

  return (
    <div className={`electron-banner electron-banner--${mode}`}>
      {mode === 'browser' ? (
        <>
          <strong>Открыт браузер, а не приложение Zametki.</strong>
          <span>
            Закройте вкладку localhost и используйте отдельное окно «Zametki» (появляется
            при <code>npm run dev</code>) или запустите{' '}
            <code>release\win-unpacked\Zametki.exe</code>.
          </span>
        </>
      ) : (
        <>
          <strong>Десктоп-режим без связи с системой.</strong>
          <span>
            Перезапустите: остановите терминал (Ctrl+C) и снова выполните{' '}
            <code>npm run dev</code>.
          </span>
        </>
      )}
    </div>
  )
}
