export const VOICE_OPEN_PHRASES = [
  'открыть ближайшее событие',
  'ближайшее событие',
  'показать ближайшее событие',
  'показать событие',
  'открыть событие',
  'открыть события',
  'открой событие',
  'открой события',
  'открой ближайшее',
  'покажи событие',
  'покажи события',
] as const

export const VOICE_NEXT_PHRASES = [
  'следующее событие',
  'следующее',
  'следующий квест',
  'дальше',
] as const

export const VOICE_PREV_PHRASES = [
  'предыдущее событие',
  'предыдущее',
  'предыдущий квест',
  'назад',
] as const

export const VOICE_PINNED_PHRASES = [
  'закреплённое событие',
  'закрепленное событие',
  'закреплённое',
  'закрепленное',
  'открыть закреплённое',
  'покажи закреплённое',
] as const

export const VOICE_STATUS_PHRASES = [
  'сколько событий',
  'статус',
  'статус событий',
  'сколько активных',
] as const

export const VOICE_TIME_LEFT_PHRASES = [
  'через сколько',
  'сколько осталось',
  'сколько осталось до ближайшего события',
  'сколько осталось до события',
  'через сколько ближайшее событие',
  'через сколько до события',
  'когда ближайшее событие',
  'когда событие',
  'осталось времени',
  'осталось до события',
] as const

export const VOICE_POSTPONE_PHRASES = [
  'отложить на час',
  'отложи на час',
  'перенести на час',
  'перенеси на час',
] as const

export const VOICE_SNOOZE_PHRASES = [
  'напомни позже',
  'отложи напоминание',
  'напоминание позже',
  'snooze',
] as const

export const VOICE_SHOW_APP_PHRASES = [
  'открыть приложение',
  'открой приложение',
  'показать приложение',
  'главное окно',
] as const

export const VOICE_SHOW_PANEL_PHRASES = [
  'показать панель',
  'открыть панель',
  'покажи панель',
  'боковая панель',
] as const

/** Только закрыть окно — событие остаётся */
export const VOICE_DISMISS_PHRASES = [
  'закрой',
  'закрыть',
  'закрой окно',
  'закрыть окно',
  'скрой',
  'скрой окно',
  'убери',
  'убери окно',
] as const

/** Завершить событие — удаление + анимация QUEST COMPLETE */
export const VOICE_COMPLETE_PHRASES = [
  'завершить',
  'завершить событие',
  'завершено',
  'событие завершено',
] as const

/** Закрыть окно события — без удаления */
export const VOICE_DISMISS_EVENT_PHRASES = [
  'закрой событие',
  'закрыть событие',
  'закрой это событие',
] as const

export const VOICE_HIDE_PANEL_PHRASES = [
  'скрой панель',
  'спрятать панель',
  'убери панель',
  'скрыть панель',
] as const

export const VOICE_DISMISS_ALL_PHRASES = [
  'закрой все',
  'закрыть все',
  'закрой все окна',
  'закрыть все окна',
  'скрой все',
  'убери все',
] as const

/** @deprecated используйте ParsedVoiceCommand */
export type VoiceCommandAction =
  | 'open-nearest'
  | 'open-next'
  | 'open-prev'
  | 'open-pinned'
  | 'open-count'
  | 'voice-status'
  | 'quest-time-left'
  | 'postpone-hour'
  | 'snooze-reminder'
  | 'show-main-app'
  | 'show-side-panel'
  | 'hide-side-panel'
  | 'dismiss-all-quests'
  | 'dismiss-quest'
  | 'complete-quest'

export type ParsedVoiceCommand = {
  action: VoiceCommandAction
  /** Для open-count — сколько окон открыть (1–10) */
  count?: number
}

export const MAX_OPEN_COUNT = 10

const WORD_NUMBERS: Record<string, number> = {
  один: 1,
  одно: 1,
  одна: 1,
  два: 2,
  две: 2,
  три: 3,
  четыре: 4,
  пять: 5,
  шесть: 6,
  семь: 7,
  восемь: 8,
  девять: 9,
  десять: 10,
}

function buildOpenCountPhrases(): string[] {
  const digits = ['1', '2', '3', '4', '5']
  const numerals = ['один', 'одна', 'два', 'две', 'три', 'четыре', 'пять']
  const counts = [...digits, ...numerals]
  const templates = [
    (n: string) => `открой ${n} событие`,
    (n: string) => `открой ${n} события`,
    (n: string) => `открыть ${n} событие`,
    (n: string) => `открыть ${n} события`,
    (n: string) => `открыть ${n} событий`,
    (n: string) => `покажи ${n} события`,
  ]
  const out: string[] = []
  for (const n of counts) {
    for (const tpl of templates) out.push(tpl(n))
  }
  return out
}

export const VOICE_OPEN_COUNT_PHRASES = buildOpenCountPhrases()

const OPEN_STEMS = ['откры', 'откр', 'показ', 'покаж']
const EVENT_STEMS = ['событ', 'собит', 'сабыт']
const NEAR_STEMS = ['ближайш', 'ближай', 'ближайше', 'ближ']
const DISMISS_STEMS = ['закр', 'скрой', 'убер']
const COMPLETE_STEMS = ['заверш', 'законч']
const NEXT_STEMS = ['следующ']
const PREV_STEMS = ['предыдущ', 'назад']
const PINNED_STEMS = ['закреп']
const STATUS_STEMS = ['статус', 'сколько событ']
const TIME_LEFT_STEMS = [
  'через сколько',
  'сколько остал',
  'осталось времен',
  'осталось до',
  'когда ближайш',
  'когда событ',
]
const POSTPONE_STEMS = ['отлож', 'перенес']
const SNOOZE_STEMS = ['напомни позже', 'напоминание позже']
const APP_STEMS = ['приложен', 'главное окно']
const PANEL_STEMS = ['панел', 'боков']

function normalizeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s]/g, ' ')
    .replace(/\bс\s+открыть\b/g, 'открыть')
    .replace(/\bсоткрыть\b/g, 'открыть')
    .replace(/\s+/g, ' ')
    .trim()
}

function containsStem(text: string, stems: readonly string[]): boolean {
  return stems.some((s) => text.includes(s))
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const next = Math.min(row[j] + 1, prev + 1, row[j - 1] + cost)
      row[j - 1] = prev
      prev = next
    }
    row[b.length] = prev
  }
  return row[b.length]
}

function fuzzyPhraseMatch(text: string, phrases: readonly string[]): boolean {
  for (const phrase of phrases) {
    if (text === phrase) return true
    if (phrase.includes(' ') && text.includes(phrase)) return true
    const phraseWords = phrase.split(' ').filter(Boolean)
    if (phraseWords.length === 1) continue
    if (text.includes(phrase)) return true
    const limit = Math.max(3, Math.floor(phrase.length * 0.28))
    if (levenshtein(text, phrase) <= limit) return true
    const textWords = text.split(' ').filter(Boolean)
    if (textWords.length >= 2 && phraseWords.length >= 2) {
      let hits = 0
      for (const pw of phraseWords) {
        if (textWords.some((tw) => tw.includes(pw) || pw.includes(tw) || levenshtein(tw, pw) <= 2)) {
          hits++
        }
      }
      if (hits >= phraseWords.length) return true
    }
  }
  return false
}

function matchesCompleteCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_COMPLETE_PHRASES)) return true
  if (containsStem(t, COMPLETE_STEMS)) return true
  if (containsStem(t, EVENT_STEMS) && containsStem(t, ['заверш', 'законч'])) return true
  return false
}

function parseCountInText(t: string): number | null {
  const digitMatch = t.match(/(?:^|\s)(\d{1,2})(?:\s|$)/)
  if (digitMatch) {
    return Math.min(MAX_OPEN_COUNT, Math.max(1, parseInt(digitMatch[1], 10)))
  }
  for (const [word, value] of Object.entries(WORD_NUMBERS)) {
    if (t.includes(word)) return value
  }
  return null
}

function parseOpenCount(t: string): number | null {
  const hasOpen = containsStem(t, OPEN_STEMS) || containsStem(t, ['покаж'])
  const hasEvent = containsStem(t, EVENT_STEMS)
  if (!hasOpen || !hasEvent) return null
  return parseCountInText(t)
}

function matchesOpenCountCommand(t: string): number | null {
  return parseOpenCount(t)
}

function matchesDismissAllCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_DISMISS_ALL_PHRASES)) return true
  return (
    containsStem(t, ['закр', 'скрой', 'убер']) &&
    (t.includes('все') || t.includes('всё'))
  )
}

function hasTimeLeftCue(t: string): boolean {
  return (
    containsStem(t, ['скольк', 'остал', 'через', 'когда']) || t.includes('осталось')
  )
}

function matchesDismissEventCommand(t: string): boolean {
  if (containsStem(t, OPEN_STEMS) || containsStem(t, NEAR_STEMS) || containsStem(t, ['покаж']))
    return false
  for (const phrase of VOICE_DISMISS_EVENT_PHRASES) {
    if (t === phrase || t.includes(phrase)) return true
  }
  return (
    containsStem(t, DISMISS_STEMS) &&
    containsStem(t, EVENT_STEMS) &&
    !containsStem(t, COMPLETE_STEMS)
  )
}

function matchesHidePanelCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_HIDE_PANEL_PHRASES)) return true
  return containsStem(t, PANEL_STEMS) && containsStem(t, ['скр', 'убер', 'спрят'])
}

function matchesDismissCommand(t: string): boolean {
  if (matchesCompleteCommand(t)) return false
  if (matchesDismissAllCommand(t)) return false
  if (matchesDismissEventCommand(t)) return false
  if (matchesHidePanelCommand(t)) return false
  if (containsStem(t, PANEL_STEMS)) return false
  if (fuzzyPhraseMatch(t, VOICE_DISMISS_PHRASES)) return true
  if (containsStem(t, DISMISS_STEMS) && !containsStem(t, EVENT_STEMS)) return true
  if (/^закр\w*$/.test(t.replace(/\s/g, '')) && t.length <= 14) return true
  return false
}

function matchesShowAppCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_SHOW_APP_PHRASES)) return true
  return containsStem(t, APP_STEMS) && containsStem(t, OPEN_STEMS)
}

function matchesShowPanelCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_SHOW_PANEL_PHRASES)) return true
  return containsStem(t, PANEL_STEMS) && containsStem(t, OPEN_STEMS)
}

function matchesTimeLeftCommand(t: string): boolean {
  if (!hasTimeLeftCue(t)) return false
  if (fuzzyPhraseMatch(t, VOICE_TIME_LEFT_PHRASES)) return true
  if (containsStem(t, TIME_LEFT_STEMS)) return true
  if (t.includes('через сколько')) return true
  if (containsStem(t, ['остал', 'осталось']) && containsStem(t, EVENT_STEMS)) return true
  return false
}

function matchesStatusCommand(t: string): boolean {
  if (matchesTimeLeftCommand(t)) return false
  if (fuzzyPhraseMatch(t, VOICE_STATUS_PHRASES)) return true
  return containsStem(t, STATUS_STEMS)
}

function matchesPostponeCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_POSTPONE_PHRASES)) return true
  return containsStem(t, POSTPONE_STEMS) && t.includes('час')
}

function matchesSnoozeCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_SNOOZE_PHRASES)) return true
  return containsStem(t, SNOOZE_STEMS)
}

function matchesNextCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_NEXT_PHRASES)) return true
  return containsStem(t, NEXT_STEMS) || t === 'дальше'
}

function matchesPrevCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_PREV_PHRASES)) return true
  return containsStem(t, PREV_STEMS)
}

function matchesPinnedCommand(t: string): boolean {
  if (fuzzyPhraseMatch(t, VOICE_PINNED_PHRASES)) return true
  return containsStem(t, PINNED_STEMS)
}

function matchesOpenCommand(t: string): boolean {
  if (t.length < 4) return false
  if (matchesOpenCountCommand(t)) return false
  if (
    containsStem(t, DISMISS_STEMS) &&
    !containsStem(t, OPEN_STEMS) &&
    !containsStem(t, NEAR_STEMS) &&
    !containsStem(t, ['покаж'])
  ) {
    return false
  }
  if (matchesShowAppCommand(t) || matchesShowPanelCommand(t)) return false
  if (hasTimeLeftCue(t) || matchesStatusCommand(t)) return false
  if (fuzzyPhraseMatch(t, VOICE_OPEN_PHRASES)) return true
  const hasAction = containsStem(t, OPEN_STEMS)
  const hasEvent = containsStem(t, EVENT_STEMS)
  const hasNear = containsStem(t, NEAR_STEMS)
  if (hasEvent && hasAction) return true
  if (hasEvent && hasNear) return true
  if (hasAction && hasNear) return true
  return false
}

export function parseVoiceCommand(transcript: string): ParsedVoiceCommand | null {
  const t = normalizeTranscript(transcript)
  if (!t) return null
  if (matchesCompleteCommand(t)) return { action: 'complete-quest' }
  if (matchesDismissAllCommand(t)) return { action: 'dismiss-all-quests' }
  if (matchesHidePanelCommand(t)) return { action: 'hide-side-panel' }
  if (matchesShowAppCommand(t)) return { action: 'show-main-app' }
  if (matchesShowPanelCommand(t)) return { action: 'show-side-panel' }
  const openCount = matchesOpenCountCommand(t)
  if (openCount) return { action: 'open-count', count: openCount }
  if (matchesDismissEventCommand(t)) return { action: 'dismiss-quest' }
  if (matchesPinnedCommand(t)) return { action: 'open-pinned' }
  if (matchesNextCommand(t)) return { action: 'open-next' }
  if (matchesPrevCommand(t)) return { action: 'open-prev' }
  if (matchesOpenCommand(t)) return { action: 'open-nearest' }
  if (matchesDismissCommand(t)) return { action: 'dismiss-quest' }
  if (matchesTimeLeftCommand(t)) return { action: 'quest-time-left' }
  if (matchesStatusCommand(t)) return { action: 'voice-status' }
  if (matchesPostponeCommand(t)) return { action: 'postpone-hour' }
  if (matchesSnoozeCommand(t)) return { action: 'snooze-reminder' }
  return null
}

export function matchesVoiceCommand(transcript: string): boolean {
  return parseVoiceCommand(transcript) !== null
}

/** Подсказочный список для UI; распознавание без grammar — по смыслу фразы */
export function voskGrammarJson(): string | null {
  return null
}

export const VOSK_MODEL_FILE = 'vosk-model-small-ru-0.22.tar.gz'

export function voskModelUrl(): string {
  return new URL(`models/${VOSK_MODEL_FILE}`, window.location.href).href
}
