import type {
  AppData,
  AppSettings,
  BoardCategory,
  BoardItem,
  BoardShapeKind,
  BoardSubcategory,
  BoardTableData,
  BoardToolPrefs,
  Category,
  Event,
  QuestModalPayload,
  QuestTask,
  ReminderPayload,
  SidebarEventItem,
  Task,
  TaskLifetime,
} from './types'
import { createTableData, defaultBoardToolPrefs, ensureCellAlign, ensureCellVAlign, tableItemSize } from './boardHelpers'

export const PAST_EVENT_RETENTION_DAYS = 7

export const defaultSettings = (): AppSettings => ({
  reminderPosition: 'bottom-right',
  reminderSoundEnabled: true,
  sidePanelEnabled: false,
  sidePanelExpanded: false,
  launchAtLogin: false,
  collapsedEventCountdowns: [],
  searchHistory: [],
  voiceCommandsEnabled: false,
  voiceTtsMode: 'neural',
  voiceTtsVoice: 'svetlana',
  questWindowBounds: undefined,
})

export function normalizeData(raw: AppData | null | undefined): AppData {
  const tasks = (raw?.tasks ?? []).map((t) => ({
    ...t,
    scheduledAt: t.scheduledAt ?? null,
  }))
  const taskLifetime = normalizeTaskLifetime(raw?.taskLifetime)
  if (raw?.taskLifetime == null) {
    taskLifetime.completedCount = tasks.filter((t) => t.completed).length
  }
  const settings = {
    ...defaultSettings(),
    ...raw?.settings,
    searchHistory: Array.isArray(raw?.settings?.searchHistory)
      ? raw.settings.searchHistory.filter((s): s is string => typeof s === 'string').slice(0, 7)
      : [],
    collapsedEventCountdowns: Array.isArray(raw?.settings?.collapsedEventCountdowns)
      ? raw.settings.collapsedEventCountdowns.filter((id): id is string => typeof id === 'string')
      : [],
    voiceCommandsEnabled: raw?.settings?.voiceCommandsEnabled === true,
    voiceTtsMode:
      raw?.settings?.voiceTtsMode === 'system' ||
      raw?.settings?.voiceTtsMode === 'off' ||
      raw?.settings?.voiceTtsMode === 'neural'
        ? raw.settings.voiceTtsMode
        : defaultSettings().voiceTtsMode,
    voiceTtsVoice:
      raw?.settings?.voiceTtsVoice === 'dmitry' || raw?.settings?.voiceTtsVoice === 'svetlana'
        ? raw.settings.voiceTtsVoice
        : defaultSettings().voiceTtsVoice,
    questWindowBounds:
      raw?.settings?.questWindowBounds &&
      typeof raw.settings.questWindowBounds.x === 'number' &&
      typeof raw.settings.questWindowBounds.y === 'number'
        ? {
            x: Math.round(raw.settings.questWindowBounds.x),
            y: Math.round(raw.settings.questWindowBounds.y),
          }
        : undefined,
  }
  return {
    categories: purgeExpiredEvents(raw?.categories ?? []),
    settings,
    tasks,
    taskLifetime,
    boardCategories: normalizeBoardCategories(raw?.boardCategories),
    boardToolPrefs: normalizeBoardToolPrefs(raw?.boardToolPrefs),
  }
}

function normalizeTableData(raw: Partial<BoardTableData> | undefined, fallbackCols = 3, fallbackRows = 3): BoardTableData {
  if (!raw || typeof raw !== 'object') return createTableData(fallbackCols, fallbackRows)
  const cols = Math.min(20, Math.max(1, typeof raw.cols === 'number' ? raw.cols : fallbackCols))
  const rows = Math.min(50, Math.max(1, typeof raw.rows === 'number' ? raw.rows : fallbackRows))
  const colWidths = Array.isArray(raw.colWidths)
    ? raw.colWidths.slice(0, cols).map((w) => (typeof w === 'number' ? Math.max(40, w) : 100))
    : Array.from({ length: cols }, () => 100)
  while (colWidths.length < cols) colWidths.push(100)
  const rowHeights = Array.isArray(raw.rowHeights)
    ? raw.rowHeights.slice(0, rows).map((h) => (typeof h === 'number' ? Math.max(24, h) : 36))
    : Array.from({ length: rows }, () => 36)
  while (rowHeights.length < rows) rowHeights.push(36)
  let cells: string[][] = Array.isArray(raw.cells) ? raw.cells.map((row) => (Array.isArray(row) ? row.map(String) : [])) : []
  while (cells.length < rows) cells.push(Array.from({ length: cols }, () => ''))
  cells = cells.slice(0, rows).map((row) => {
    const r = row.slice(0, cols)
    while (r.length < cols) r.push('')
    return r
  })
  const base = { cols, rows, colWidths, rowHeights, cells, cellAlign: raw.cellAlign, cellVAlign: raw.cellVAlign }
  return { ...base, cellAlign: ensureCellAlign(base as BoardTableData), cellVAlign: ensureCellVAlign(base as BoardTableData) }
}

function normalizeShapeKind(raw: unknown): BoardShapeKind {
  if (raw === 'circle' || raw === 'ellipse' || raw === 'triangle') return raw
  return 'rect'
}

function normalizeBoardToolPrefs(raw?: BoardToolPrefs | null): BoardToolPrefs {
  const base = defaultBoardToolPrefs()
  if (!raw || typeof raw !== 'object') return base
  const pickColors = (arr: unknown) =>
    Array.isArray(arr) ? arr.filter((c): c is string => typeof c === 'string').slice(0, 10) : []
  return {
    lastTextColor: typeof raw.lastTextColor === 'string' ? raw.lastTextColor : base.lastTextColor,
    lastBorderColor: typeof raw.lastBorderColor === 'string' ? raw.lastBorderColor : base.lastBorderColor,
    customTextColors: pickColors(raw.customTextColors),
    customBorderColors: pickColors(raw.customBorderColors),
    lastFontSize:
      typeof raw.lastFontSize === 'number' && raw.lastFontSize >= 8 && raw.lastFontSize <= 72
        ? raw.lastFontSize
        : base.lastFontSize,
    lastTextAlign:
      raw.lastTextAlign === 'center' || raw.lastTextAlign === 'right' ? raw.lastTextAlign : raw.lastTextAlign === 'left' ? 'left' : base.lastTextAlign,
    lastTextVAlign:
      raw.lastTextVAlign === 'middle' || raw.lastTextVAlign === 'bottom' ? raw.lastTextVAlign : raw.lastTextVAlign === 'top' ? 'top' : base.lastTextVAlign,
  }
}

function normalizeBoardItem(raw: Partial<BoardItem> & { id: string }): BoardItem {
  const type: BoardItem['type'] =
    raw.type === 'image' ? 'image' : raw.type === 'table' ? 'table' : raw.type === 'shape' ? 'shape' : 'text'
  const tableData = type === 'table' ? normalizeTableData(raw.tableData) : undefined
  const tdSize = tableData ? tableItemSize(tableData) : null
  const shapeKind = type === 'shape' ? normalizeShapeKind(raw.shapeKind) : undefined
  return {
    id: raw.id,
    type,
    x: typeof raw.x === 'number' ? raw.x : 40,
    y: typeof raw.y === 'number' ? raw.y : 40,
    width:
      type === 'table' && tdSize
        ? tdSize.width
        : typeof raw.width === 'number'
          ? Math.max(80, raw.width)
          : type === 'image'
            ? 240
            : type === 'shape'
              ? 120
              : 200,
    height:
      type === 'table' && tdSize
        ? tdSize.height
        : typeof raw.height === 'number'
          ? Math.max(48, raw.height)
          : type === 'image'
            ? 180
            : type === 'shape'
              ? 120
              : 100,
    content: raw.content ?? '',
    imageData: type === 'image' ? raw.imageData : undefined,
    textColor: typeof raw.textColor === 'string' ? raw.textColor : undefined,
    borderColor: typeof raw.borderColor === 'string' ? raw.borderColor : undefined,
    fillColor: typeof raw.fillColor === 'string' ? raw.fillColor : undefined,
    fontSize:
      typeof raw.fontSize === 'number' && raw.fontSize >= 8 && raw.fontSize <= 72 ? raw.fontSize : undefined,
    textAlign: raw.textAlign === 'center' || raw.textAlign === 'right' ? raw.textAlign : raw.textAlign === 'left' ? 'left' : undefined,
    textVAlign: raw.textVAlign === 'middle' || raw.textVAlign === 'bottom' ? raw.textVAlign : raw.textVAlign === 'top' ? 'top' : undefined,
    shapeKind,
    tableData,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  }
}

function normalizeBoardSubcategory(raw: Partial<BoardSubcategory> & { id: string }): BoardSubcategory {
  return {
    id: raw.id,
    name: raw.name ?? 'Без названия',
    items: (raw.items ?? []).map((item) =>
      normalizeBoardItem(typeof item === 'object' && item && 'id' in item ? (item as BoardItem) : { id: String(item), type: 'text' })
    ),
  }
}

function normalizeBoardCategory(raw: Partial<BoardCategory> & { id: string }): BoardCategory {
  return {
    id: raw.id,
    name: raw.name ?? 'Без названия',
    subcategories: (raw.subcategories ?? []).map((sub) =>
      normalizeBoardSubcategory(typeof sub === 'object' && sub && 'id' in sub ? (sub as BoardSubcategory) : { id: String(sub), name: 'Подкатегория' })
    ),
  }
}

export function normalizeBoardCategories(raw?: BoardCategory[] | null): BoardCategory[] {
  if (!Array.isArray(raw)) return []
  return raw.map((cat) =>
    normalizeBoardCategory(typeof cat === 'object' && cat && 'id' in cat ? cat : { id: String(cat), name: 'Категория' })
  )
}

export function defaultTaskLifetime(): TaskLifetime {
  return { completedCount: 0, overdueRemovedCount: 0, completionHistory: [] }
}

export function normalizeTaskLifetime(raw?: TaskLifetime | null): TaskLifetime {
  const history = Array.isArray(raw?.completionHistory)
    ? raw.completionHistory.filter((iso) => typeof iso === 'string' && iso.length > 0)
    : []
  return {
    completedCount: Math.max(0, raw?.completedCount ?? 0),
    overdueRemovedCount: Math.max(0, raw?.overdueRemovedCount ?? 0),
    completionHistory: history,
  }
}

export interface TaskStats {
  total: number
  completed: number
  /** Не выполнено, срок не прошёл */
  active: number
  /** Не выполнено, scheduledAt в прошлом */
  overdue: number
  rate: number
  completedPct: number
  activePct: number
  overduePct: number
}

export function isTaskOverdue(task: Task, nowMs = Date.now()): boolean {
  if (task.completed || !task.scheduledAt) return false
  return new Date(task.scheduledAt).getTime() < nowMs
}

export function getTaskStats(
  tasks: Task[],
  lifetime?: TaskLifetime | null
): TaskStats {
  const life = normalizeTaskLifetime(lifetime)
  const completed = life.completedCount
  const overdueLive = tasks.filter((t) => isTaskOverdue(t)).length
  const overdue = overdueLive + life.overdueRemovedCount
  const active = tasks.filter((t) => !t.completed && !isTaskOverdue(t)).length
  const total = completed + active + overdue
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0
  const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0
  const activePct = total > 0 ? Math.round((active / total) * 100) : 0
  const overduePct = total > 0 ? Math.round((overdue / total) * 100) : 0
  return {
    total,
    completed,
    active,
    overdue,
    rate,
    completedPct,
    activePct,
    overduePct,
  }
}

export type TaskActivityPeriod = 'week' | 'month' | 'year'

export interface TaskDayPoint {
  key: string
  label: string
  subLabel?: string
  count: number
}

function countCompletedBetween(
  tasks: Task[],
  history: string[],
  startMs: number,
  endMs: number
): number {
  let count = 0
  for (const t of tasks) {
    if (!t.completed || !t.completedAt) continue
    const tms = new Date(t.completedAt).getTime()
    if (!Number.isNaN(tms) && tms >= startMs && tms < endMs) count++
  }
  for (const iso of history) {
    const tms = new Date(iso).getTime()
    if (!Number.isNaN(tms) && tms >= startMs && tms < endMs) count++
  }
  return count
}

/** Выполненные задачи по дням (устаревший вызов — неделя пн–вс) */
export function getTaskCompletionsPerDay(
  tasks: Task[],
  _days = 7
): TaskDayPoint[] {
  return getTaskCompletionsForWeek(tasks, getCalendarWeekKey())
}

/** YYYY-MM-DD по локальному календарю (без сдвига UTC в toISOString) */
export function localDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseLocalDateKey(key: string): Date {
  const [y, m, day] = key.split('-').map(Number)
  return new Date(y, m - 1, day, 12, 0, 0, 0)
}

export function shiftWeekKey(weekMondayKey: string, weeks: number): string {
  const d = parseLocalDateKey(weekMondayKey)
  d.setDate(d.getDate() + weeks * 7)
  return getCalendarWeekKey(d)
}

export function formatWeekRangeLabel(weekMondayKey: string): string {
  const monday = parseLocalDateKey(weekMondayKey)
  const sunday = new Date(monday)
  sunday.setDate(sunday.getDate() + 6)
  const a = monday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
  const b = sunday.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: monday.getFullYear() !== sunday.getFullYear() ? 'numeric' : undefined,
  })
  return `${a} – ${b}`
}

/** Пн–вс выбранной недели */
export function getTaskCompletionsForWeek(
  tasks: Task[],
  weekMondayKey: string,
  lifetime?: TaskLifetime | null
): TaskDayPoint[] {
  const history = normalizeTaskLifetime(lifetime).completionHistory ?? []
  return getWeekDayColumns(parseLocalDateKey(weekMondayKey)).map((day) => ({
    key: day.key,
    label: day.weekday,
    subLabel: day.dateLabel,
    count: countCompletedBetween(tasks, history, day.dayStart, day.dayEnd),
  }))
}

/** По дням выбранного месяца */
export function getTaskCompletionsForMonth(
  tasks: Task[],
  year: number,
  month: number,
  lifetime?: TaskLifetime | null
): TaskDayPoint[] {
  const history = normalizeTaskLifetime(lifetime).completionHistory ?? []
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const points: TaskDayPoint[] = []
  for (let day = 1; day <= daysInMonth; day++) {
    const dayStart = new Date(year, month, day)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(dayStart)
    dayEnd.setDate(dayEnd.getDate() + 1)
    const weekday = dayStart.toLocaleDateString('ru-RU', { weekday: 'short' })
    points.push({
      key: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      label: String(day),
      subLabel: weekday,
      count: countCompletedBetween(tasks, history, dayStart.getTime(), dayEnd.getTime()),
    })
  }
  return points
}

const MONTH_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
]

/** По месяцам выбранного года */
export function getTaskCompletionsForYear(
  tasks: Task[],
  year: number,
  lifetime?: TaskLifetime | null
): TaskDayPoint[] {
  const history = normalizeTaskLifetime(lifetime).completionHistory ?? []
  return MONTH_SHORT.map((label, month) => {
    const dayStart = new Date(year, month, 1)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(year, month + 1, 1)
    dayEnd.setHours(0, 0, 0, 0)
    return {
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
      label,
      count: countCompletedBetween(tasks, history, dayStart.getTime(), dayEnd.getTime()),
    }
  })
}

export function getTaskActivityPoints(
  tasks: Task[],
  period: TaskActivityPeriod,
  opts: { weekKey: string; year: number; month: number },
  lifetime?: TaskLifetime | null
): TaskDayPoint[] {
  if (period === 'week') return getTaskCompletionsForWeek(tasks, opts.weekKey, lifetime)
  if (period === 'month') {
    return getTaskCompletionsForMonth(tasks, opts.year, opts.month, lifetime)
  }
  return getTaskCompletionsForYear(tasks, opts.year, lifetime)
}

/** Момент для отображения на недельной шкале времени */
export function getTaskTimelineAt(task: Task): string {
  if (task.scheduledAt) return task.scheduledAt
  if (task.completed && task.completedAt) return task.completedAt
  return task.createdAt
}

export interface WeekDayColumn {
  key: string
  weekday: string
  dateLabel: string
  dayStart: number
  dayEnd: number
  isToday: boolean
}

/** Понедельник 00:00 недели, в которой находится date (пн–вс) */
export function getMondayOfWeek(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const daysSinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - daysSinceMonday)
  return d
}

/** Ключ текущей календарной недели (локальный понедельник YYYY-MM-DD) */
export function getCalendarWeekKey(date = new Date()): string {
  return localDateKey(getMondayOfWeek(date))
}

/** 7 столбцов: понедельник … воскресенье недели, в которой anchor */
export function getWeekDayColumns(anchor: Date = new Date()): WeekDayColumn[] {
  const cols: WeekDayColumn[] = []
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const monday = getMondayOfWeek(anchor)

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const dayEnd = new Date(d)
    dayEnd.setDate(dayEnd.getDate() + 1)
    cols.push({
      key: localDateKey(d),
      weekday: d.toLocaleDateString('ru-RU', { weekday: 'short' }),
      dateLabel: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      dayStart: d.getTime(),
      dayEnd: dayEnd.getTime(),
      isToday: d.getTime() === todayStart.getTime(),
    })
  }
  return cols
}

export const TIMELINE_HOURS = 24
export const TIMELINE_BLOCK_HOURS = 1

/** Позиция по вертикали с отступом, чтобы 00:00 и 24:00 не обрезались */
export function timelineHourTopPercent(
  hour: number,
  edgePadPercent = 0
): number {
  if (edgePadPercent <= 0) return (hour / TIMELINE_HOURS) * 100
  const span = 100 - 2 * edgePadPercent
  return edgePadPercent + (hour / TIMELINE_HOURS) * span
}

export function taskTimelinePosition(
  iso: string,
  edgePadPercent = 0
): {
  topPercent: number
  heightPercent: number
} {
  const d = new Date(iso)
  const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
  const pad = edgePadPercent
  const span = pad > 0 ? 100 - 2 * pad : 100
  const topPercent = pad + (h / TIMELINE_HOURS) * span
  const heightPercent = (TIMELINE_BLOCK_HOURS / TIMELINE_HOURS) * span
  return {
    topPercent: Math.min(100 - pad - heightPercent, Math.max(pad, topPercent)),
    heightPercent,
  }
}

/** Ключ часового слота: день + час (20:20 и 20:30 → один слот 20:00–21:00) */
export function getTimelineSlotKey(dayKey: string, iso: string): string {
  const d = new Date(iso)
  const hh = String(d.getHours()).padStart(2, '0')
  return `${dayKey}T${hh}`
}

export function formatHourSlotLabel(hour: number): string {
  const start = String(hour).padStart(2, '0')
  const end = hour === 23 ? '24' : String(hour + 1).padStart(2, '0')
  return `${start}:00–${end}:00`
}

/** Позиция блока на весь час (ровно одна ячейка сетки) */
export function hourSlotPosition(
  hour: number,
  edgePadPercent = 0
): { topPercent: number; heightPercent: number } {
  const pad = edgePadPercent
  const span = pad > 0 ? 100 - 2 * pad : 100
  const hourSpan = span / TIMELINE_HOURS
  return {
    topPercent: pad + hour * hourSpan,
    heightPercent: hourSpan,
  }
}

function hourFromSlotKey(slotKey: string): number {
  const part = slotKey.split('T')[1] ?? '0'
  return parseInt(part, 10)
}

export interface TimelineTaskSlot {
  slotKey: string
  dayKey: string
  at: string
  timeLabel: string
  topPercent: number
  heightPercent: number
  tasks: Task[]
}

export function groupTasksIntoTimelineSlots(
  dayTasks: Task[],
  dayKey: string,
  edgePadPercent = 0
): TimelineTaskSlot[] {
  const bySlot = new Map<string, Task[]>()
  for (const task of dayTasks) {
    const at = getTaskTimelineAt(task)
    const key = getTimelineSlotKey(dayKey, at)
    const list = bySlot.get(key) ?? []
    list.push(task)
    bySlot.set(key, list)
  }
  return Array.from(bySlot.entries())
    .map(([slotKey, slotTasks]) => {
      const hour = hourFromSlotKey(slotKey)
      const pos = hourSlotPosition(hour, edgePadPercent)
      return {
        slotKey,
        dayKey,
        at: getTaskTimelineAt(slotTasks[0]),
        timeLabel: formatHourSlotLabel(hour),
        ...pos,
        tasks: slotTasks,
      }
    })
    .sort((a, b) => hourFromSlotKey(a.slotKey) - hourFromSlotKey(b.slotKey))
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1
    const aDate = a.completed && a.completedAt ? a.completedAt : a.createdAt
    const bDate = b.completed && b.completedAt ? b.completedAt : b.createdAt
    return new Date(bDate).getTime() - new Date(aDate).getTime()
  })
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatEventDate(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatEventTime(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function toLocalInputValue(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromLocalInputValue(value: string): string {
  return value ? new Date(value).toISOString() : ''
}

export type EventTimeStatus = 'upcoming' | 'past'

export function getEventTimeStatus(
  eventAt: string,
  now = Date.now()
): EventTimeStatus | null {
  const t = new Date(eventAt).getTime()
  if (!eventAt || Number.isNaN(t)) return null
  return t > now ? 'upcoming' : 'past'
}

export interface SearchEventHit {
  event: Event
  categoryId: string
  subcategoryId: string
  categoryName: string
  subcategoryName: string
}

export type EventTimeFilter = 'all' | 'upcoming' | 'past' | 'pinned'

/** Удаляет прошедшие события старше PAST_EVENT_RETENTION_DAYS дней */
export function purgeExpiredEvents(categories: Category[], now = Date.now()): Category[] {
  const cutoff = now - PAST_EVENT_RETENTION_DAYS * 86_400_000
  return categories.map((c) => ({
    ...c,
    subcategories: c.subcategories.map((s) => ({
      ...s,
      events: s.events.filter((e) => {
        const t = new Date(e.eventAt).getTime()
        if (!e.eventAt || Number.isNaN(t)) return true
        return t > cutoff
      }),
    })),
  }))
}

export function daysUntilAutoDelete(eventAt: string, now = Date.now()): number | null {
  const t = new Date(eventAt).getTime()
  if (!eventAt || Number.isNaN(t) || t > now) return null
  const deleteAt = t + PAST_EVENT_RETENTION_DAYS * 86_400_000
  return Math.max(0, Math.ceil((deleteAt - now) / 86_400_000))
}

export interface EventCountdown {
  days: number
  hours: number
  minutes: number
  seconds: number
}

/** Оставшееся время до eventAt (только для будущих событий) */
export function getEventCountdown(eventAt: string, now = Date.now()): EventCountdown | null {
  const target = new Date(eventAt).getTime()
  if (!eventAt || Number.isNaN(target) || target <= now) return null
  let diff = Math.floor((target - now) / 1000)
  const days = Math.floor(diff / 86400)
  diff -= days * 86400
  const hours = Math.floor(diff / 3600)
  diff -= hours * 3600
  const minutes = Math.floor(diff / 60)
  const seconds = diff - minutes * 60
  return { days, hours, minutes, seconds }
}

export function formatEventCountdown(c: EventCountdown): string {
  if (c.days > 0) {
    return `${c.days} дн. ${c.hours} ч. ${c.minutes} мин.`
  }
  return `${c.hours} ч. ${c.minutes} мин. ${c.seconds} сек.`
}

export function formatDeleteInDays(days: number): string {
  if (days <= 0) return 'скоро'
  if (days === 1) return '1 день'
  if (days >= 2 && days <= 4) return `${days} дня`
  return `${days} дней`
}

export function pushSearchHistory(history: string[], query: string): string[] {
  const q = query.trim()
  if (!q) return history
  return [q, ...history.filter((h) => h !== q)].slice(0, 7)
}

/** Сортировка по дате события (eventAt), от ранних к поздним */
export function compareByEventDate(eventAtA: string, eventAtB: string): number {
  const ta = new Date(eventAtA).getTime()
  const tb = new Date(eventAtB).getTime()
  const aInvalid = !eventAtA || Number.isNaN(ta)
  const bInvalid = !eventAtB || Number.isNaN(tb)
  if (aInvalid && bInvalid) return 0
  if (aInvalid) return 1
  if (bInvalid) return -1
  return ta - tb
}

export function sortEventHitsByDate(hits: SearchEventHit[]): SearchEventHit[] {
  return [...hits].sort((a, b) =>
    compareByEventDate(a.event.eventAt, b.event.eventAt)
  )
}

/** Закреплённые сверху, затем по дате */
export function sortEventHitsByPinThenDate(hits: SearchEventHit[]): SearchEventHit[] {
  return [...hits].sort((a, b) => {
    const pa = a.event.pinned ? 1 : 0
    const pb = b.event.pinned ? 1 : 0
    if (pa !== pb) return pb - pa
    return compareByEventDate(a.event.eventAt, b.event.eventAt)
  })
}

export function collectAllEvents(data: AppData): SearchEventHit[] {
  const hits: SearchEventHit[] = []
  for (const category of data.categories) {
    for (const sub of category.subcategories) {
      for (const event of sub.events) {
        hits.push({
          event,
          categoryId: category.id,
          subcategoryId: sub.id,
          categoryName: category.name,
          subcategoryName: sub.name,
        })
      }
    }
  }
  return sortEventHitsByPinThenDate(hits)
}

export function filterEventsByStatus(
  hits: SearchEventHit[],
  filter: EventTimeFilter
): SearchEventHit[] {
  if (filter === 'all') return hits
  if (filter === 'pinned') return hits.filter((h) => h.event.pinned)
  return hits.filter((h) => getEventTimeStatus(h.event.eventAt) === filter)
}

export interface SearchEventsScope {
  categoryId?: string
  subcategoryId?: string
}

export function searchEvents(
  data: AppData,
  query: string,
  scope?: SearchEventsScope
): SearchEventHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: SearchEventHit[] = []
  for (const category of data.categories) {
    if (scope?.categoryId && category.id !== scope.categoryId) continue
    for (const sub of category.subcategories) {
      if (scope?.subcategoryId && sub.id !== scope.subcategoryId) continue
      for (const event of sub.events) {
        const hay = `${event.title} ${event.description} ${category.name} ${sub.name}`.toLowerCase()
        if (hay.includes(q)) hits.push({
          event,
          categoryId: category.id,
          subcategoryId: sub.id,
          categoryName: category.name,
          subcategoryName: sub.name,
        })
      }
    }
  }
  return sortEventHitsByPinThenDate(hits)
}

export function sortEvents(events: Event[]): Event[] {
  return [...events].sort((a, b) => compareByEventDate(a.eventAt, b.eventAt))
}

export function removeEventFromData(
  data: AppData,
  categoryId: string,
  subcategoryId: string,
  eventId: string
): AppData {
  return {
    ...data,
    categories: data.categories.map((c) => {
      if (c.id !== categoryId) return c
      return {
        ...c,
        subcategories: c.subcategories.map((s) => {
          if (s.id !== subcategoryId) return s
          return {
            ...s,
            events: s.events.filter((e) => e.id !== eventId),
          }
        }),
      }
    }),
  }
}

export function completeEventInData(
  data: AppData,
  categoryId: string,
  subcategoryId: string,
  eventId: string,
  completedAt = new Date().toISOString()
): AppData {
  return {
    ...data,
    categories: data.categories.map((c) => {
      if (c.id !== categoryId) return c
      return {
        ...c,
        subcategories: c.subcategories.map((s) => {
          if (s.id !== subcategoryId) return s
          return {
            ...s,
            events: s.events.map((e) =>
              e.id === eventId ? { ...e, eventAt: completedAt } : e
            ),
          }
        }),
      }
    }),
  }
}

export function findEventContext(
  data: AppData,
  eventId: string
): { category: Category; subcategoryName: string; event: Event } | null {
  for (const category of data.categories) {
    for (const sub of category.subcategories) {
      const event = sub.events.find((e) => e.id === eventId)
      if (event) {
        return { category, subcategoryName: sub.name, event }
      }
    }
  }
  return null
}

export function collectUpcomingEvents(
  data: AppData,
  now = Date.now()
): SidebarEventItem[] {
  const items: SidebarEventItem[] = []
  for (const category of data.categories) {
    for (const sub of category.subcategories) {
      for (const event of sub.events) {
        const t = new Date(event.eventAt).getTime()
        if (!event.eventAt || Number.isNaN(t) || t < now) continue
        items.push({
          eventId: event.id,
          title: event.title,
          categoryName: category.name,
          subcategoryName: sub.name,
          eventAt: event.eventAt,
          pinned: event.pinned,
        })
      }
    }
  }
  return items.sort((a, b) => compareByEventDate(a.eventAt, b.eventAt))
}

export function collectDueReminders(data: AppData, now = Date.now()): ReminderPayload[] {
  const due: ReminderPayload[] = []
  for (const category of data.categories) {
    for (const sub of category.subcategories) {
      for (const event of sub.events) {
        if (event.reminded) continue
        const remindTime = new Date(event.remindAt).getTime()
        if (!event.remindAt || Number.isNaN(remindTime)) continue
        if (remindTime <= now) {
          due.push({
            eventId: event.id,
            categoryName: category.name,
            subcategoryName: sub.name,
            title: event.title,
            description: event.description,
            eventAt: event.eventAt,
          })
        }
      }
    }
  }
  return due
}

/** Ближайшее предстоящее событие (закреплённые первыми) */
export function getNearestUpcomingEvent(
  data: AppData,
  now = Date.now()
): SearchEventHit | null {
  return getUpcomingEventHits(data, now)[0] ?? null
}

/** Все предстоящие события, закреплённые сверху */
export function getUpcomingEventHits(data: AppData, now = Date.now()): SearchEventHit[] {
  return sortEventHitsByPinThenDate(
    collectAllEvents(data).filter(
      (h) => getEventTimeStatus(h.event.eventAt, now) === 'upcoming'
    )
  )
}

export function findEventHitById(data: AppData, eventId: string): SearchEventHit | null {
  return collectAllEvents(data).find((h) => h.event.id === eventId) ?? null
}

/** Смещение по списку предстоящих: anchor — текущее открытое событие */
export function getUpcomingEventAtOffset(
  data: AppData,
  offset: number,
  anchorEventId?: string | null,
  now = Date.now()
): SearchEventHit | null {
  const hits = getUpcomingEventHits(data, now)
  if (!hits.length) return null

  if (anchorEventId) {
    const idx = hits.findIndex((h) => h.event.id === anchorEventId)
    const base = idx >= 0 ? idx : 0
    const target = base + offset
    return hits[target] ?? null
  }

  if (offset < 0 || offset >= hits.length) return null
  return hits[offset]
}

export function getPinnedUpcomingEvent(data: AppData, now = Date.now()): SearchEventHit | null {
  return getUpcomingEventHits(data, now).find((h) => h.event.pinned) ?? null
}

export function formatEventCountdownShort(c: EventCountdown): string {
  if (c.days > 0) return `${c.days} дн. ${c.hours} ч.`
  if (c.hours > 0) return `${c.hours} ч. ${c.minutes} мин.`
  if (c.minutes > 0) return `${c.minutes} мин.`
  return `${c.seconds} сек.`
}

function pluralActiveEvents(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return `${n} активное событие`
  return `${n} активных`
}

export function formatVoiceEventsStatus(data: AppData, now = Date.now()): string {
  const hits = getUpcomingEventHits(data, now)
  if (!hits.length) return 'Нет активных событий'
  const cd = getEventCountdown(hits[0].event.eventAt, now)
  const when = cd ? formatEventCountdownShort(cd) : 'скоро'
  return `${pluralActiveEvents(hits.length)}, ближайшее через ${when}`
}

export function formatVoiceTimeUntilEvent(eventAt: string, now = Date.now()): string | null {
  const cd = getEventCountdown(eventAt, now)
  if (!cd) return null
  return `Осталось ${formatEventCountdownShort(cd)}`
}

export function formatVoiceTimeUntilHit(hit: SearchEventHit, now = Date.now()): string | null {
  const cd = getEventCountdown(hit.event.eventAt, now)
  if (!cd) return null
  const title = hit.event.title.trim() || 'событие'
  return `До «${title}» осталось ${formatEventCountdownShort(cd)}`
}

function mapEventInData(
  data: AppData,
  eventId: string,
  map: (event: Event) => Event
): AppData {
  return {
    ...data,
    categories: data.categories.map((cat) => ({
      ...cat,
      subcategories: cat.subcategories.map((sub) => ({
        ...sub,
        events: sub.events.map((e) => (e.id === eventId ? map(e) : e)),
      })),
    })),
  }
}

export function postponeEventInData(
  data: AppData,
  eventId: string,
  ms: number,
  now = Date.now()
): AppData {
  return mapEventInData(data, eventId, (event) => {
    const eventAtMs = new Date(event.eventAt).getTime()
    const nextEventAt = Number.isNaN(eventAtMs) ? now + ms : eventAtMs + ms
    let nextRemindAt = event.remindAt
    if (event.remindAt) {
      const remindMs = new Date(event.remindAt).getTime()
      if (!Number.isNaN(remindMs)) nextRemindAt = new Date(remindMs + ms).toISOString()
    }
    return {
      ...event,
      eventAt: new Date(nextEventAt).toISOString(),
      remindAt: nextRemindAt,
      reminded: false,
    }
  })
}

export function snoozeEventReminderInData(
  data: AppData,
  eventId: string,
  snoozeMs: number,
  now = Date.now()
): AppData {
  return mapEventInData(data, eventId, (event) => ({
    ...event,
    remindAt: new Date(now + snoozeMs).toISOString(),
    reminded: false,
  }))
}

export function buildQuestTasksFromEvent(event: Event, now = Date.now()): QuestTask[] {
  const tasks: QuestTask[] = [
    { id: 'when', label: 'Когда', progress: formatDateTime(event.eventAt) },
  ]
  const countdown = getEventCountdown(event.eventAt, now)
  if (countdown) {
    tasks.push({
      id: 'countdown',
      label: 'Осталось',
      progress: formatEventCountdown(countdown),
    })
  }
  const desc = event.description.trim()
  if (desc) {
    desc.split('\n').filter(Boolean).forEach((line, i) => {
      tasks.push({ id: `desc-${i}`, label: line.trim(), progress: '' })
    })
  }
  return tasks
}

export function buildQuestPayloadFromHit(hit: SearchEventHit, now = Date.now()): QuestModalPayload {
  return {
    eventId: hit.event.id,
    categoryName: hit.categoryName,
    subcategoryName: hit.subcategoryName,
    title: hit.event.title,
    description: hit.event.description,
    eventAt: hit.event.eventAt,
    headerTitle: 'QUEST INFO',
    subtitle: `[Ближайшее событие: ${hit.event.title}]`,
    goalLabel: 'ДЕТАЛИ',
    tasks: buildQuestTasksFromEvent(hit.event, now),
  }
}

export function buildPreviewQuestPayload(): QuestModalPayload {
  return {
    eventId: 'preview',
    categoryName: 'Игра',
    subcategoryName: 'Рейд',
    title: 'Собрание гильдии',
    description: 'Подготовить расходники\nПроверить экипировку',
    eventAt: new Date(Date.now() + 3600_000).toISOString(),
    headerTitle: 'QUEST INFO',
    subtitle: '[Ближайшее событие: Собрание гильдии]',
    goalLabel: 'ДЕТАЛИ',
    tasks: [
      { id: 'when', label: 'Когда', progress: formatDateTime(new Date(Date.now() + 3600_000).toISOString()) },
      { id: 'countdown', label: 'Осталось', progress: '1 ч.' },
      { id: 'desc-0', label: 'Подготовить расходники', progress: '' },
      { id: 'desc-1', label: 'Проверить экипировку', progress: '' },
    ],
  }
}

export const emptyData = (): AppData => ({
  categories: [],
  settings: defaultSettings(),
  tasks: [],
  taskLifetime: defaultTaskLifetime(),
  boardCategories: [],
  boardToolPrefs: defaultBoardToolPrefs(),
})
