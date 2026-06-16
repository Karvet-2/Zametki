import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import './quest-modal.css'
import { useOfflineVoiceCommands } from './hooks/useOfflineVoiceCommands'

function VoiceListenerApp() {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    document.body.classList.add('voice-listener-body')
    void window.api.loadData().then((raw) => {
      setEnabled(Boolean(raw.settings?.voiceCommandsEnabled))
    })
    const unsubData = window.api.onDataChanged?.(() => {
      void window.api.loadData().then((raw) => {
        setEnabled(Boolean(raw.settings?.voiceCommandsEnabled))
      })
    })
    return () => {
      document.body.classList.remove('voice-listener-body')
      unsubData?.()
    }
  }, [])

  const { status, listening, lastHeard, partial, error, actionHint } =
    useOfflineVoiceCommands(enabled)

  const label =
    !enabled
      ? 'Голос выкл.'
      : status === 'loading-model'
        ? 'Загрузка модели…'
        : status === 'error'
          ? 'Ошибка'
          : listening
            ? 'Слушаю (офлайн)…'
            : 'Голос вкл.'

  return (
    <div className="voice-listener-panel" title="Голосовые команды Zametki (Vosk, без интернета)">
      <span
        className={`voice-listener-dot ${listening ? 'is-on' : ''} ${status === 'loading-model' ? 'is-loading' : ''}`}
        aria-hidden
      />
      <span className="voice-listener-label">{label}</span>
      {(partial || lastHeard) && (
        <span className="voice-listener-heard">{partial || lastHeard}</span>
      )}
      {actionHint && <span className="voice-listener-hint">{actionHint}</span>}
      {error && <span className="voice-listener-error">{error}</span>}
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(<VoiceListenerApp />)
