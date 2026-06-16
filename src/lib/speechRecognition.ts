export type SpeechRecognitionCtor = new () => SpeechRecognition

export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechErrorMessage(error: string): string {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Доступ к распознаванию речи запрещён'
    case 'no-speech':
      return 'Речь не обнаружена — попробуйте громче'
    case 'audio-capture':
      return 'Микрофон занят другим приложением'
    case 'network':
      return 'Нужно подключение к интернету для распознавания речи'
    case 'aborted':
      return 'Проверка прервана'
    default:
      return `Ошибка распознавания: ${error}`
  }
}

export function micErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Доступ к микрофону запрещён — разрешите в настройках Windows'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Микрофон не найден'
  }
  if (name === 'NotReadableError') {
    return 'Микрофон занят другим приложением'
  }
  return 'Не удалось получить доступ к микрофону'
}
