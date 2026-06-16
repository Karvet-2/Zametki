import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import type { Readable } from 'stream'

const DEFAULT_VOICE = 'ru-RU-SvetlanaNeural'

function streamToBuffer(stream: Readable): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    stream.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    })
    stream.on('close', () => resolve(Buffer.concat(chunks)))
    stream.on('error', reject)
  })
}

/** Microsoft Edge neural TTS (нужен интернет). Новый клиент на каждый запрос — стабильнее ws. */
export async function synthesizeNeuralSpeech(
  text: string,
  voiceName = DEFAULT_VOICE
): Promise<Buffer> {
  const trimmed = text.trim()
  if (!trimmed) return Buffer.alloc(0)

  const tts = new MsEdgeTTS()
  await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
  const { audioStream } = tts.toStream(trimmed, {
    rate: '-3%',
    pitch: '-2Hz',
  })
  return streamToBuffer(audioStream)
}
