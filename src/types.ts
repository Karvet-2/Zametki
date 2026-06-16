export interface Event {
  id: string
  title: string
  description: string
  eventAt: string
  remindAt: string
  pinned: boolean
  reminded: boolean
  createdAt: string
}

export interface Subcategory {
  id: string
  name: string
  events: Event[]
}

export interface Category {
  id: string
  name: string
  subcategories: Subcategory[]
}

export type ReminderPosition =
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-left'
  | 'center'

export type VoiceTtsMode = 'neural' | 'system' | 'off'

export type VoiceTtsVoice = 'svetlana' | 'dmitry'

/** Позиция оверлея на рабочем столе (квест / голос) */
export type OverlayPosition =
  | ReminderPosition
  | 'center-left'
  | 'center-right'
  | 'top-center'
  | 'bottom-center'

export interface AppSettings {
  reminderPosition: ReminderPosition
  reminderSoundEnabled: boolean
  sidePanelEnabled: boolean
  /** Развёрнута ли боковая панель (иначе только кнопка-вкладка) */
  sidePanelExpanded: boolean
  /** Запускать приложение при входе в Windows (собранный .exe) */
  launchAtLogin: boolean
  /** ID событий со свёрнутым таймером в основном списке */
  collapsedEventCountdowns?: string[]
  /** Последние поисковые запросы (до 7) */
  searchHistory?: string[]
  /** Слушать голосовые команды («открыть ближайшее событие») */
  voiceCommandsEnabled?: boolean
  /** Озвучка ответов: neural — Microsoft Edge, system — Windows, off — только текст */
  voiceTtsMode?: VoiceTtsMode
  /** Голос для нейронной озвучки */
  voiceTtsVoice?: VoiceTtsVoice
  /** Сохранённая позиция окна квеста (перетаскивание) */
  questWindowBounds?: { x: number; y: number }
  /** @deprecated используйте questWindowBounds */
  questOverlayPosition?: OverlayPosition
  /** @deprecated звук отключён */
  questOverlaySoundEnabled?: boolean
}

export type BoardTextAlign = 'left' | 'center' | 'right'

export type BoardVerticalAlign = 'top' | 'middle' | 'bottom'

/** Сохранённые настройки панели инструментов доски */
export interface BoardToolPrefs {
  lastTextColor?: string
  lastBorderColor?: string
  customTextColors: string[]
  customBorderColors: string[]
  lastFontSize?: number
  lastTextAlign?: BoardTextAlign
  lastTextVAlign?: BoardVerticalAlign
}

export interface SidebarEventItem {
  eventId: string
  title: string
  categoryName: string
  subcategoryName: string
  eventAt: string
  pinned: boolean
}

export interface Task {
  id: string
  title: string
  description: string
  /** Время на недельном графике (если пусто — берётся createdAt / completedAt) */
  scheduledAt: string | null
  completed: boolean
  completedAt: string | null
  createdAt: string
}

/** Счётчики, которые не уменьшаются при удалении задачи из списка */
export interface TaskLifetime {
  /** Сколько раз отметили задачу выполненной */
  completedCount: number
  /** Удалённые просроченные (не выполненные) задачи */
  overdueRemovedCount: number
  /** completedAt удалённых выполненных задач — для графика активности */
  completionHistory?: string[]
}

export interface AppData {
  categories: Category[]
  settings?: AppSettings
  tasks?: Task[]
  taskLifetime?: TaskLifetime
  /** Доски с заметками и картинками */
  boardCategories?: BoardCategory[]
  /** Палитра и последние цвета доски */
  boardToolPrefs?: BoardToolPrefs
}

export type BoardItemType = 'text' | 'image' | 'table' | 'shape'

export type BoardShapeKind = 'rect' | 'circle' | 'ellipse' | 'triangle'

export type BoardTableSelection =
  | { kind: 'all' }
  | { kind: 'row'; index: number }
  | { kind: 'col'; index: number }
  | { kind: 'cell'; row: number; col: number }

export interface BoardTableData {
  cols: number
  rows: number
  colWidths: number[]
  rowHeights: number[]
  cells: string[][]
  cellAlign?: BoardTextAlign[][]
  cellVAlign?: BoardVerticalAlign[][]
  cellFontSize?: number[][]
  cellTextColor?: string[][]
}

export interface BoardItem {
  id: string
  type: BoardItemType
  x: number
  y: number
  width: number
  height: number
  content: string
  /** data URL для type === 'image' */
  imageData?: string
  textColor?: string
  borderColor?: string
  fillColor?: string
  fontSize?: number
  textAlign?: BoardTextAlign
  textVAlign?: BoardVerticalAlign
  shapeKind?: BoardShapeKind
  tableData?: BoardTableData
  createdAt: string
  updatedAt: string
}

export interface BoardSubcategory {
  id: string
  name: string
  items: BoardItem[]
}

export interface BoardCategory {
  id: string
  name: string
  subcategories: BoardSubcategory[]
}

export type ActiveTab = 'events' | 'board' | 'tasks' | 'settings'

export interface ReminderPayload {
  eventId: string
  categoryName: string
  subcategoryName: string
  title: string
  description: string
  eventAt: string
}

export interface QuestTask {
  id: string
  label: string
  progress: string
  done?: boolean
}

export interface QuestModalPayload {
  eventId: string
  categoryName: string
  subcategoryName: string
  title: string
  description: string
  eventAt: string
  headerTitle?: string
  subtitle?: string
  goalLabel?: string
  tasks?: QuestTask[]
  position?: OverlayPosition
  playSound?: boolean
}
