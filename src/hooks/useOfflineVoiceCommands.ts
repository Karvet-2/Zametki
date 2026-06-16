import { useCallback, useEffect, useRef, useState } from 'react'
import { createModel } from '../voice/voskCreateModel'
import { runVoiceCommand } from '../lib/voiceCommandRunner'
import { parseVoiceCommand, voskGrammarJson, voskModelUrl } from '../lib/voicePhrases'
import { speakFeedback, stopSpeakFeedback, bindVoiceAudioContext } from '../voice/speakFeedback'
import { normalizeData } from '../utils'
import type { VoiceTtsMode } from '../types'
import type { OfflineVoiceStatus, VoiceCommandsSnapshot } from '../types/voice'

export type { OfflineVoiceStatus, VoiceCommandsSnapshot } from '../types/voice'

export function useOfflineVoiceCommands(enabled: boolean) {
  const [status, setStatus] = useState<OfflineVoiceStatus>('off')
  const [listening, setListening] = useState(false)
  const [lastHeard, setLastHeard] = useState<string | null>(null)
  const [partial, setPartial] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionHint, setActionHint] = useState<string | null>(null)

  const modelRef = useRef<Awaited<ReturnType<typeof createModel>> | null>(null)
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const recognizerRef = useRef<InstanceType<
    Awaited<ReturnType<typeof createModel>>['KaldiRecognizer']
  > | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cooldownRef = useRef(0)
  const lastCmdKeyRef = useRef('')
  const ttsModeRef = useRef<VoiceTtsMode>('neural')

  useEffect(() => {
    if (!enabled) return
    const syncTtsMode = () => {
      void window.api.loadData().then((raw) => {
        ttsModeRef.current = normalizeData(raw).settings?.voiceTtsMode ?? 'neural'
      })
    }
    syncTtsMode()
    const unsub = window.api.onDataChanged?.(syncTtsMode)
    return () => unsub?.()
  }, [enabled])

  const feedback = useCallback((msg: string, speak = false) => {
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    setActionHint(msg)
    hintTimerRef.current = setTimeout(() => setActionHint(null), 4500)
    if (speak) void speakFeedback(msg, ttsModeRef.current)
  }, [])

  const handleTranscript = useCallback(
    (text: string) => {
      const cmd = parseVoiceCommand(text.trim())
      if (!cmd) return
      void (async () => {
        const now = Date.now()
        const key = `${cmd.action}:${cmd.count ?? ''}:${text.trim().toLowerCase()}`
        if (now - cooldownRef.current < 1800 && key === lastCmdKeyRef.current) return
        cooldownRef.current = now
        lastCmdKeyRef.current = key
        await runVoiceCommand(cmd, feedback)
      })()
    },
    [feedback]
  )

  const cleanup = useCallback(() => {
    bindVoiceAudioContext(null)
    processorRef.current?.disconnect()
    processorRef.current = null
    audioContextRef.current?.close().catch(() => undefined)
    audioContextRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    recognizerRef.current?.remove()
    recognizerRef.current = null
    modelRef.current?.terminate()
    modelRef.current = null
    setListening(false)
  }, [])

  useEffect(() => {
    if (!enabled) {
      cleanup()
      setStatus('off')
      setError(null)
      return
    }

    let cancelled = false

    const start = async () => {
      setStatus('loading-model')
      setError(null)
      setPartial(null)

      try {
        const modelUrl = voskModelUrl()
        const model = await createModel(modelUrl, -1)
        if (cancelled) {
          model.terminate()
          return
        }
        modelRef.current = model

        const sampleRate = 16000
        const grammar = voskGrammarJson()
        const recognizer = grammar
          ? new model.KaldiRecognizer(sampleRate, grammar)
          : new model.KaldiRecognizer(sampleRate)
        recognizerRef.current = recognizer
        recognizer.setWords(true)

        recognizer.on('result', (message) => {
          if (message.event !== 'result') return
          const text = message.result.text?.trim() ?? ''
          if (!text) return
          setLastHeard(text)
          setPartial(null)
          handleTranscript(text)
        })

        recognizer.on('partialresult', (message) => {
          if (message.event !== 'partialresult') return
          const p = message.result.partial?.trim()
          if (!p) return
          setPartial(p)
        })

        const stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: true,
            channelCount: 1,
            sampleRate: { ideal: sampleRate },
          },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream

        const audioContext = new AudioContext()
        audioContextRef.current = audioContext
        bindVoiceAudioContext(audioContext)
        await audioContext.resume().catch(() => undefined)

        const source = audioContext.createMediaStreamSource(stream)
        const processor = audioContext.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        processor.onaudioprocess = (event) => {
          try {
            recognizer.acceptWaveform(event.inputBuffer)
          } catch {
            /* ignore */
          }
        }

        source.connect(processor)
        const silent = audioContext.createGain()
        silent.gain.value = 0
        processor.connect(silent)
        silent.connect(audioContext.destination)

        setStatus('ready')
        setListening(true)
      } catch (err) {
        if (cancelled) return
        const msg =
          err instanceof Error && err.message.includes('404')
            ? 'Модель не найдена. В терминале: npm run voice:model'
            : err instanceof Error
              ? err.message
              : 'Не удалось запустить офлайн-распознавание'
        setError(msg)
        setStatus('error')
        cleanup()
      }
    }

    void start()

    return () => {
      cancelled = true
      cleanup()
    }
  }, [enabled, cleanup, handleTranscript])

  useEffect(
    () => () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
      stopSpeakFeedback()
    },
    []
  )

  const snapshot: VoiceCommandsSnapshot = {
    enabled,
    status,
    listening,
    lastHeard,
    partial,
    error,
    actionHint,
  }

  useEffect(() => {
    window.api.reportVoiceStatus?.(snapshot)
  }, [enabled, status, listening, lastHeard, partial, error, actionHint])

  return snapshot
}
