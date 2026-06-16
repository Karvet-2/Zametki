import type { VoiceTtsMode } from '../types'

let currentAudio: HTMLAudioElement | null = null
let systemVoice: SpeechSynthesisVoice | null = null
let voicesInit = false
/** AudioContext с микрофона — разблокирует воспроизведение без клика */
let voiceAudioContext: AudioContext | null = null

export function bindVoiceAudioContext(ctx: AudioContext | null) {
  voiceAudioContext = ctx
}

function scoreRussianVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase()
  const lang = v.lang.toLowerCase()
  let score = 0
  if (lang.startsWith('ru')) score += 10
  if (name.includes('neural') || name.includes('natural') || name.includes('online')) score += 40
  if (name.includes('google')) score += 25
  if (name.includes('microsoft')) score += 15
  if (name.includes('irina') || name.includes('svetlana') || name.includes('dmitry')) score += 20
  if (name.includes('desktop')) score += 5
  if (v.localService) score += 3
  if (v.default) score += 2
  if (name.includes('mobile') || name.includes('compact')) score -= 8
  return score
}

function pickBestRussianVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const russian = voices.filter((v) => v.lang.toLowerCase().startsWith('ru'))
  const pool = russian.length ? russian : voices
  if (!pool.length) return null
  return [...pool].sort((a, b) => scoreRussianVoice(b) - scoreRussianVoice(a))[0]
}

function ensureSystemVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  if (!systemVoice) {
    systemVoice = pickBestRussianVoice(window.speechSynthesis.getVoices())
  }
  if (!voicesInit) {
    voicesInit = true
    window.speechSynthesis.onvoiceschanged = () => {
      systemVoice = pickBestRussianVoice(window.speechSynthesis.getVoices())
    }
  }
  return systemVoice
}

function stopPlayback() {
  currentAudio?.pause()
  if (currentAudio?.src.startsWith('blob:')) {
    URL.revokeObjectURL(currentAudio.src)
  }
  currentAudio = null
  window.speechSynthesis?.cancel()
}

async function unlockAudioPlayback() {
  if (voiceAudioContext && voiceAudioContext.state === 'suspended') {
    try {
      await voiceAudioContext.resume()
    } catch {
      /* ignore */
    }
  }
}

function playAudioBase64(b64: string, mime: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      resolve(ok)
    }

    try {
      const binary = atob(b64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
      const audio = new Audio(url)
      currentAudio = audio

      audio.onended = () => {
        URL.revokeObjectURL(url)
        if (currentAudio === audio) currentAudio = null
        done(true)
      }
      audio.onerror = () => {
        URL.revokeObjectURL(url)
        if (currentAudio === audio) currentAudio = null
        done(false)
      }
      void audio.play().catch(() => done(false))
    } catch {
      done(false)
    }
  })
}

function speakSystem(text: string): void {
  if (!('speechSynthesis' in window)) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'ru-RU'
  utterance.rate = 0.96
  utterance.pitch = 0.98
  const voice = ensureSystemVoice()
  if (voice) utterance.voice = voice
  window.speechSynthesis.speak(utterance)
}

async function speakNeural(text: string): Promise<boolean> {
  await unlockAudioPlayback()
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const b64 = await window.api.speakNeuralTts?.(text)
      if (b64 && (await playAudioBase64(b64, 'audio/mpeg'))) return true
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 120))
  }
  return false
}

export async function speakFeedback(text: string, mode: VoiceTtsMode = 'neural'): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed || mode === 'off') return

  stopPlayback()

  if (mode === 'neural') {
    await speakNeural(trimmed)
    return
  }

  if (mode === 'system') {
    speakSystem(trimmed)
  }
}

export function stopSpeakFeedback() {
  stopPlayback()
}
