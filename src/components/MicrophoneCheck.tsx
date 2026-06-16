import { useCallback, useEffect, useRef, useState } from 'react'
import {
  measureMicLevelPeak,
  requestMicrophoneAccess,
  stopStream,
} from '../lib/microphoneCheck'

type Phase = 'idle' | 'access' | 'level' | 'mic-ok' | 'error'

export function MicrophoneCheck() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [deviceLabel, setDeviceLabel] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [peakLevel, setPeakLevel] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)

  const cleanup = useCallback(() => {
    if (streamRef.current) {
      stopStream(streamRef.current)
      streamRef.current = null
    }
    setLevel(0)
  }, [])

  useEffect(() => () => cleanup(), [cleanup])

  const runTest = async () => {
    cleanup()
    setError(null)
    setWarning(null)
    setDeviceLabel(null)

    setPhase('access')
    const access = await requestMicrophoneAccess()
    if (!access.ok) {
      setPhase('error')
      setError(access.message)
      return
    }

    streamRef.current = access.stream
    setDeviceLabel(access.label)
    setPhase('level')

    const peak = await measureMicLevelPeak(access.stream, setLevel, 2200)
    setPeakLevel(peak)

    stopStream(access.stream)
    streamRef.current = null
    setLevel(0)

    if (peak >= 0.04) {
      setPhase('mic-ok')
    } else if (peak >= 0.01) {
      setWarning('Сигнал слабый — говорите громче или подойдите ближе к микрофону.')
      setPhase('mic-ok')
    } else {
      setPhase('error')
      setError(
        'Звук почти не поступает. Проверьте микрофон в Windows и повторите.'
      )
    }
  }

  const busy = phase === 'access' || phase === 'level'

  return (
    <div className="mic-check">
      <p className="mic-check-note">
        Проверяет доступ к микрофону и уровень сигнала. Распознавание фраз — офлайн
        (Vosk), после <code>npm run voice:model</code>.
      </p>
      <div className="mic-check-actions">
        <button type="button" className="btn" onClick={() => void runTest()} disabled={busy}>
          {busy ? 'Проверка…' : 'Проверить микрофон'}
        </button>
      </div>

      {phase === 'access' && (
        <p className="mic-check-status">Запрос доступа к микрофону…</p>
      )}

      {phase === 'level' && deviceLabel && (
        <div className="mic-check-level-block">
          <p className="mic-check-status">
            Микрофон: <strong>{deviceLabel}</strong>
          </p>
          <div className="mic-check-meter" aria-hidden>
            <div className="mic-check-meter-fill" style={{ width: `${Math.round(level * 100)}%` }} />
          </div>
          <p className="mic-check-hint">Скажите что-нибудь — смотрите на полоску уровня…</p>
        </div>
      )}

      {phase === 'mic-ok' && (
        <div className="mic-check-ok">
          <p className="mic-check-status mic-check-status--ok">Микрофон работает</p>
          {deviceLabel && <p className="mic-check-hint">Устройство: {deviceLabel}</p>}
          {peakLevel > 0 && (
            <p className="mic-check-hint">
              Уровень сигнала: {peakLevel >= 0.04 ? 'нормальный' : 'слабый'}
            </p>
          )}
          {warning && <p className="mic-check-status mic-check-status--warn">{warning}</p>}
        </div>
      )}

      {phase === 'error' && error && (
        <p className="mic-check-status mic-check-status--err">{error}</p>
      )}
    </div>
  )
}
