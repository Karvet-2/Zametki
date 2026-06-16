/**
 * Скачивает русскую модель Vosk (~45 МБ) в public/models/
 * Запуск: npm run voice:model
 */
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import AdmZip from 'adm-zip'
import * as tar from 'tar'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const outDir = path.join(root, 'public', 'models')
const zipFile = path.join(outDir, 'vosk-model-small-ru-0.22.zip')
const modelDir = path.join(outDir, 'vosk-model-small-ru-0.22')
const outFile = path.join(outDir, 'vosk-model-small-ru-0.22.tar.gz')

const MIRRORS = [
  'https://huggingface.co/rhasspy/vosk-models/resolve/main/ru/vosk-model-small-ru-0.22.zip',
  'https://alphacephei.com/vosk/models/vosk-model-small-ru-0.22.zip',
]
/** Полный zip ~44–46 МБ */
const MIN_ZIP_BYTES = 40_000_000

function downloadWithCurl() {
  fs.mkdirSync(outDir, { recursive: true })
  const tmpFile = zipFile + '.part'
  if (fs.existsSync(tmpFile)) {
    try { fs.unlinkSync(tmpFile) } catch { /* ignore */ }
  }

  let lastErr = null
  for (const url of MIRRORS) {
    console.log('Скачивание модели Vosk (русский, ~45 МБ)…')
    console.log(url)
    console.log('(это может занять несколько минут)\n')

    const result = spawnSync(
      'curl.exe',
      ['-L', '--fail', '--retry', '3', '--retry-delay', '2', '--speed-limit', '1000', '--speed-time', '60', '-o', tmpFile, url],
      { stdio: 'inherit', shell: false }
    )

    if (result.status !== 0) {
      lastErr = 'curl не смог скачать файл'
      try { fs.unlinkSync(tmpFile) } catch { /* ignore */ }
      console.warn('\nЗеркало не сработало, пробуем следующее…\n')
      continue
    }

    const size = fs.statSync(tmpFile).size
    if (size < MIN_ZIP_BYTES) {
      lastErr = `Файл слишком маленький (${Math.round(size / 1024)} КБ)`
      try { fs.unlinkSync(tmpFile) } catch { /* ignore */ }
      console.warn('\nЗагрузка оборвалась, пробуем следующее зеркало…\n')
      continue
    }

    try {
      if (fs.existsSync(zipFile)) fs.unlinkSync(zipFile)
    } catch { /* ignore */ }
    fs.renameSync(tmpFile, zipFile)
    console.log(`\nСкачано: ${Math.round(size / 1024 / 1024)} МБ`)
    return
  }

  throw new Error(lastErr || 'Не удалось скачать модель ни с одного зеркала')
}

async function packModel() {
  console.log('Распаковка…')
  if (fs.existsSync(modelDir)) {
    fs.rmSync(modelDir, { recursive: true, force: true })
  }

  const zip = new AdmZip(zipFile)
  zip.extractAllTo(outDir, true)

  const extracted = fs.readdirSync(outDir).find((n) => n.startsWith('vosk-model-small-ru'))
  if (!extracted) {
    throw new Error('Не найдена папка модели после распаковки')
  }
  const extractedPath = path.join(outDir, extracted)
  if (extractedPath !== modelDir && fs.existsSync(extractedPath)) {
    fs.renameSync(extractedPath, modelDir)
  }

  console.log('Создание tar.gz для vosk-browser…')
  if (fs.existsSync(outFile)) fs.unlinkSync(outFile)
  await tar.c(
    {
      gzip: true,
      file: outFile,
      cwd: outDir,
    },
    ['vosk-model-small-ru-0.22']
  )

  fs.unlinkSync(zipFile)
  const size = fs.statSync(outFile).size
  console.log(`\nГотово: ${outFile}`)
  console.log(`Размер: ${Math.round(size / 1024 / 1024)} МБ`)
}

async function main() {
  if (fs.existsSync(outFile)) {
    const stat = fs.statSync(outFile)
    if (stat.size > 10_000_000) {
      console.log('Модель уже есть:', outFile, `(${Math.round(stat.size / 1024 / 1024)} МБ)`)
      return
    }
  }

  downloadWithCurl()
  await packModel()
}

main().catch((err) => {
  console.error('\nОшибка:', err.message || err)
  console.error('\nВручную:')
  console.error('1. Скачайте zip с Hugging Face:')
  console.error('   https://huggingface.co/rhasspy/vosk-models/resolve/main/ru/vosk-model-small-ru-0.22.zip')
  console.error('2. Положите zip в public/models/')
  console.error('3. Снова: npm run voice:model')
  process.exit(1)
})
