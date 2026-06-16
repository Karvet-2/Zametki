import {
  getSpeechRecognition,
  micErrorMessage,
  speechErrorMessage,
} from './speechRecognition'

export async function requestMicrophoneAccess(): Promise<
  { ok: true; label: string; stream: MediaStream } | { ok: false; message: string }
> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { ok: false, message: 'Браузер не поддерживает доступ к микрофону' }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const track = stream.getAudioTracks()[0]
    const label = track?.label?.trim() || 'Микрофон'
    return { ok: true, label, stream }
  } catch (err) {
    return { ok: false, message: micErrorMessage(err) }
  }
}

export function watchMicLevel(
  stream: MediaStream,
  onLevel: (level: number) => void
): () => void {
  const ctx = new AudioContext()
  const source = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  source.connect(analyser)
  const data = new Uint8Array(analyser.frequencyBinCount)
  let raf = 0

  const tick = () => {
    analyser.getByteFrequencyData(data)
    let sum = 0
    for (let i = 0; i < data.length; i++) sum += data[i]
    const avg = sum / data.length / 255
    onLevel(Math.min(1, avg * 2.2))
    raf = requestAnimationFrame(tick)
  }
  tick()

  return () => {
    cancelAnimationFrame(raf)
    void ctx.close()
  }
}

export function stopStream(stream: MediaStream) {
  stream.getTracks().forEach((t) => t.stop())
}

export function measureMicLevelPeak(
  stream: MediaStream,
  onLevel: (level: number) => void,
  durationMs: number
): Promise<number> {
  let peak = 0
  const stopWatch = watchMicLevel(stream, (level) => {
    peak = Math.max(peak, level)
    onLevel(level)
  })
  return new Promise((resolve) => {
    setTimeout(() => {
      stopWatch()
      resolve(peak)
    }, durationMs)
  })
}

const TEST_DURATION_MS = 8000

export function runSpeechRecognitionTest(handlers: {
  onInterim: (text: string) => void
  onDone: (result: { transcript: string; heard: boolean }) => void
  onError: (message: string, code?: string) => void
}): () => void {
  const Ctor = getSpeechRecognition()
  if (!Ctor) {
    handlers.onError('Распознавание речи недоступно в этом окне')
    return () => undefined
  }

  const recognition = new Ctor()
  recognition.lang = 'ru-RU'
  recognition.continuous = true
  recognition.interimResults = true
  recognition.maxAlternatives = 1

  const parts: string[] = []
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const finish = () => {
    if (stopped) return
    stopped = true
    if (timer) clearTimeout(timer)
    recognition.onend = null
    recognition.onresult = null
    recognition.onerror = null
    try {
      recognition.stop()
    } catch {
      /* ignore */
    }
    const transcript = parts.join(' ').trim()
    handlers.onDone({ transcript, heard: transcript.length > 0 })
  }

  recognition.onresult = (event) => {
    let interim = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const chunk = event.results[i][0]?.transcript ?? ''
      if (event.results[i].isFinal) {
        if (chunk.trim()) parts.push(chunk.trim())
      } else {
        interim += chunk
      }
    }
    const live = [...parts, interim.trim()].filter(Boolean).join(' ')
    if (live) handlers.onInterim(live)
  }

  recognition.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return
    finish()
    handlers.onError(speechErrorMessage(e.error), e.error)
  }

  recognition.onend = () => {
    if (!stopped) finish()
  }

  try {
    recognition.start()
  } catch {
    handlers.onError('Не удалось запустить распознавание речи')
    return () => undefined
  }

  timer = setTimeout(finish, TEST_DURATION_MS)

  return finish
}
