let audioCtx: AudioContext | null = null

function getContext(): AudioContext | null {
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) audioCtx = new Ctor()
  if (audioCtx.state === 'suspended') void audioCtx.resume()
  return audioCtx
}

function tone(ctx: AudioContext, freq: number, start: number, duration: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.22, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration)
}

/** Короткий двухтоновый сигнал для напоминания */
export function playNotificationSound() {
  try {
    const ctx = getContext()
    if (!ctx) return
    const t = ctx.currentTime
    tone(ctx, 880, t, 0.12)
    tone(ctx, 1174.66, t + 0.14, 0.18)
  } catch {
    /* autoplay / AudioContext может быть недоступен */
  }
}
