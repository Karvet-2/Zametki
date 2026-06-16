import { useEffect, useState } from 'react'
import type { VoiceCommandsSnapshot } from '../types/voice'

export function VoiceCommandsStatus() {
  const [voice, setVoice] = useState<VoiceCommandsSnapshot | null>(null)

  useEffect(() => {
    return window.api.onVoiceStatus?.((payload) => {
      setVoice(payload as VoiceCommandsSnapshot)
    })
  }, [])

  if (!voice?.enabled) {
    return (
      <p className="settings-hint voice-status-line voice-status-line--muted">
        Включите галочку выше — голос запустится в отдельном окне поверх экрана.
      </p>
    )
  }

  const { status, listening, lastHeard, partial, error, actionHint } = voice

  const main =
    status === 'loading-model'
      ? 'Загрузка модели Vosk…'
      : status === 'error'
        ? `Ошибка: ${error ?? 'не удалось запустить'}`
        : listening
          ? 'Слушаю. Скажите «открыть ближайшее событие».'
          : 'Голос включён, ожидание микрофона…'

  return (
    <div className="voice-status-block">
      <p
        className={`voice-status-line ${status === 'error' ? 'voice-status-line--err' : listening ? 'voice-status-line--ok' : ''}`}
      >
        {main}
      </p>
      {(partial || lastHeard) && (
        <p className="voice-status-line voice-status-line--muted">
          Распознано: <strong>{partial || lastHeard}</strong>
        </p>
      )}
      {actionHint && <p className="voice-status-line voice-status-line--warn">{actionHint}</p>}
    </div>
  )
}
