import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { toLocalInputValue } from '../utils'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

type SegmentKey = 'day' | 'month' | 'year' | 'hour' | 'minute'
type Segments = Record<SegmentKey, string>

const SEGMENT_ORDER: SegmentKey[] = ['day', 'month', 'year', 'hour', 'minute']
const SEGMENT_MAX: Record<SegmentKey, number> = {
  day: 2,
  month: 2,
  year: 4,
  hour: 2,
  minute: 2,
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function parseValue(value: string) {
  if (!value) return null
  const [d, t] = value.split('T')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min] = (t || '00:00').split(':').map(Number)
  if (!y || !m || !day) return null
  return { y, m: m - 1, d: day, h: h || 0, min: min || 0 }
}

function buildValue(y: number, m: number, d: number, h: number, min: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}T${pad(h)}:${pad(min)}`
}

function valueToSegments(value: string, smartYear = false): Segments {
  const p = parseValue(value)
  if (!p) {
    return {
      day: '',
      month: '',
      year: smartYear ? String(new Date().getFullYear()) : '',
      hour: '',
      minute: '',
    }
  }
  return {
    day: pad(p.d),
    month: pad(p.m + 1),
    year: String(p.y),
    hour: pad(p.h),
    minute: pad(p.min),
  }
}

function segmentOrder(smartYear: boolean): SegmentKey[] {
  return smartYear ? ['day', 'month', 'hour', 'minute'] : SEGMENT_ORDER
}

function effectiveYear(seg: Segments, smartYear: boolean): string {
  if (seg.year.length === 4) return seg.year
  if (smartYear) return String(new Date().getFullYear())
  return seg.year
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate()
}

function sanitizeDigits(raw: string, maxLen: number) {
  return raw.replace(/\D/g, '').slice(0, maxLen)
}

const YEAR_MIN = 1970
const YEAR_MAX = 2099

/** Не дополняем нулём, пока сегмент вводят (например 5 → 53, а не сразу 05). */
function canNormalize(seg: Segments, smartYear = false): boolean {
  const { day, month, hour, minute } = seg
  const year = effectiveYear(seg, smartYear)
  if (!day || !month || year.length !== 4) return false
  if (day.length === 1 && Number(day) < 4) return false
  if (month.length === 1 && Number(month) === 0) return false
  const monthNum = Number(month)
  if (monthNum < 1 || monthNum > 12) return false
  const y = Number(year)
  if (Number.isNaN(y) || y < YEAR_MIN || y > YEAR_MAX) return false
  if (hour.length === 1 && Number(hour) < 3) return false
  if (minute.length === 1 && Number(minute) < 6) return false
  return true
}

function normalizeSegments(seg: Segments, smartYear = false): Segments | null {
  const { day, month } = seg
  const year = effectiveYear(seg, smartYear)
  const hour = seg.hour || '00'
  const minute = seg.minute || '00'
  if (!canNormalize({ ...seg, year }, smartYear)) return null

  const y = Number(year)
  const m = Number(month) - 1
  let d = Number(day)
  const h = Number(hour)
  const min = Number(minute)

  if (
    Number.isNaN(y) ||
    Number.isNaN(m) ||
    Number.isNaN(d) ||
    Number.isNaN(h) ||
    Number.isNaN(min) ||
    m < 0 ||
    m > 11
  ) {
    return null
  }

  const maxDay = daysInMonth(y, m)
  d = clamp(d, 1, maxDay)

  return {
    day: pad(d),
    month: pad(m + 1),
    year: String(y),
    hour: pad(clamp(h, 0, 23)),
    minute: pad(clamp(min, 0, 59)),
  }
}

function segmentsToValue(seg: Segments, smartYear = false): string | null {
  const n = normalizeSegments(seg, smartYear)
  if (!n) return null
  return buildValue(
    Number(n.year),
    Number(n.month) - 1,
    Number(n.day),
    Number(n.hour),
    Number(n.minute)
  )
}

function shouldAutoAdvance(key: SegmentKey, digits: string): boolean {
  if (digits.length >= SEGMENT_MAX[key]) return true
  if (key === 'day' && digits.length === 1 && Number(digits) >= 4) return true
  if (key === 'month' && digits.length === 1 && Number(digits) >= 2) return true
  if (key === 'hour' && digits.length === 1 && Number(digits) >= 3) return true
  if (key === 'minute' && digits.length === 1 && Number(digits) >= 6) return true
  return false
}

interface CalendarCell {
  y: number
  m: number
  d: number
  muted: boolean
}

function buildCalendarGrid(viewYear: number, viewMonth: number): CalendarCell[] {
  const first = new Date(viewYear, viewMonth, 1)
  const start = (first.getDay() + 6) % 7
  const daysInMonthCount = new Date(viewYear, viewMonth + 1, 0).getDate()
  const prevDays = new Date(viewYear, viewMonth, 0).getDate()
  const cells: CalendarCell[] = []

  for (let i = start - 1; i >= 0; i--) {
    const d = prevDays - i
    const m = viewMonth === 0 ? 11 : viewMonth - 1
    const y = viewMonth === 0 ? viewYear - 1 : viewYear
    cells.push({ y, m, d, muted: true })
  }
  for (let d = 1; d <= daysInMonthCount; d++) {
    cells.push({ y: viewYear, m: viewMonth, d, muted: false })
  }
  let d = 1
  let m = viewMonth === 11 ? 0 : viewMonth + 1
  let y = viewMonth === 11 ? viewYear + 1 : viewYear
  while (cells.length < 42) {
    cells.push({ y, m, d, muted: true })
    d++
  }
  return cells
}

interface Props {
  value: string
  onChange: (value: string) => void
  className?: string
  placeholder?: string
  title?: string
  required?: boolean
  /** Год по умолчанию — текущий; ввод: день → месяц → время; год меняется по клику */
  smartYear?: boolean
}

export type DateTimePickerHandle = {
  /** Сохранить введённую дату/время перед отправкой формы */
  flushCommit: () => string
}

export const DateTimePicker = forwardRef<DateTimePickerHandle, Props>(
  function DateTimePicker(
    { value, onChange, className = '', title, required, smartYear = false },
    ref
  ) {
  const rootRef = useRef<HTMLDivElement>(null)
  const hoursRef = useRef<HTMLDivElement>(null)
  const minsRef = useRef<HTMLDivElement>(null)
  const segmentsRef = useRef<Segments>(valueToSegments(value))
  const editingKeyRef = useRef<SegmentKey | null>(null)
  const inputRefs = useRef<Record<SegmentKey, HTMLInputElement | null>>({
    day: null,
    month: null,
    year: null,
    hour: null,
    minute: null,
  })

  const [open, setOpen] = useState(false)
  const [segments, setSegments] = useState<Segments>(() => valueToSegments(value, smartYear))
  segmentsRef.current = segments
  const order = segmentOrder(smartYear)

  const parsed = parseValue(value)
  const now = new Date()
  const [viewYear, setViewYear] = useState(() => parsed?.y ?? now.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => parsed?.m ?? now.getMonth())

  useEffect(() => {
    if (editingKeyRef.current) return
    setSegments(valueToSegments(value, smartYear))
  }, [value, smartYear])

  useImperativeHandle(
    ref,
    () => ({
      flushCommit: () => {
        editingKeyRef.current = null
        setOpen(false)
        const next = segmentsRef.current
        const normalized = normalizeSegments(
          {
            ...next,
            hour: next.hour || '00',
            minute: next.minute || '00',
          },
          smartYear
        )
        if (normalized) {
          setSegments(normalized)
          const v = segmentsToValue(normalized, smartYear)
          if (v) {
            onChange(v)
            return v
          }
        }
        if (order.every((k) => !next[k])) {
          onChange('')
          return ''
        }
        return value
      },
    }),
    [onChange, order, smartYear, value]
  )

  useEffect(() => {
    const form = rootRef.current?.closest('form')
    if (!form) return
    const onFormSubmit = () => {
      setOpen(false)
      editingKeyRef.current = null
    }
    form.addEventListener('submit', onFormSubmit, true)
    return () => form.removeEventListener('submit', onFormSubmit, true)
  }, [])

  const focusSegment = useCallback((key: SegmentKey) => {
    const el = inputRefs.current[key]
    el?.focus()
    el?.select()
  }, [])

  const focusNext = useCallback(
    (key: SegmentKey) => {
      if (key === 'year') {
        focusSegment('hour')
        return
      }
      const i = order.indexOf(key)
      if (i < 0 || i >= order.length - 1) return
      focusSegment(order[i + 1])
    },
    [focusSegment, order]
  )

  const focusPrev = useCallback(
    (key: SegmentKey) => {
      if (key === 'hour' && smartYear) {
        focusSegment('month')
        return
      }
      if (key === 'year') {
        focusSegment('month')
        return
      }
      const i = order.indexOf(key)
      if (i <= 0) return
      focusSegment(order[i - 1])
    },
    [focusSegment, order, smartYear]
  )

  const commitSegments = useCallback(
    (next: Segments) => {
      const normalized = normalizeSegments(next, smartYear)
      if (normalized) {
        setSegments(normalized)
        const v = segmentsToValue(normalized, smartYear)
        if (v) onChange(v)
        return
      }
      if (order.every((k) => !next[k])) onChange('')
    },
    [onChange, order, smartYear]
  )

  const updateSegment = useCallback(
    (key: SegmentKey, raw: string) => {
      const digits = sanitizeDigits(raw, SEGMENT_MAX[key])
      setSegments((prev) => {
        const next = { ...prev, [key]: digits }
        segmentsRef.current = next

        if (key === 'year' && digits.length === 4) {
          const y = Number(digits)
          if (!Number.isNaN(y)) setViewYear(y)
        }
        if (key === 'month' && digits.length >= 1) {
          const mn = Number(digits)
          if (mn >= 1 && mn <= 12) setViewMonth(mn - 1)
        }

        if (shouldAutoAdvance(key, digits)) {
          requestAnimationFrame(() => focusNext(key))
        }

        if (canNormalize(next, smartYear)) {
          const v = segmentsToValue(next, smartYear)
          if (v) onChange(v)
        }

        return next
      })
    },
    [focusNext, onChange]
  )

  const handleBlur = useCallback(() => {
    commitSegments(segmentsRef.current)
  }, [commitSegments])

  const closePicker = useCallback(() => {
    commitSegments(segmentsRef.current)
    setOpen(false)
  }, [commitSegments])

  useEffect(() => {
    if (!open) return
    const p = parseValue(value)
    if (p) {
      setViewYear(p.y)
      setViewMonth(p.m)
    }
  }, [open, value])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePicker()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, closePicker])

  useEffect(() => {
    if (!open) return
    const scrollSel = (el: HTMLDivElement | null, sel: string) => {
      el?.querySelector(sel)?.scrollIntoView({ block: 'center' })
    }
    const h = parsed?.h ?? now.getHours()
    const min = parsed?.min ?? now.getMinutes()
    requestAnimationFrame(() => {
      scrollSel(hoursRef.current, `[data-h="${h}"]`)
      scrollSel(minsRef.current, `[data-m="${min}"]`)
    })
  }, [open, parsed?.h, parsed?.min])

  const grid = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  )

  const selectedKey = parsed ? `${parsed.y}-${parsed.m}-${parsed.d}` : null
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`

  const patch = (y: number, m: number, d: number, h: number, min: number) => {
    const v = buildValue(y, m, d, h, min)
    onChange(v)
    const seg = valueToSegments(v, smartYear)
    setSegments(seg)
    segmentsRef.current = seg
  }

  const pickDay = (cell: CalendarCell) => {
    const h = parsed?.h ?? now.getHours()
    const min = parsed?.min ?? now.getMinutes()
    patch(cell.y, cell.m, cell.d, h, min)
  }

  const currentYear = new Date().getFullYear()
  const yearIsDefault =
    smartYear &&
    (segments.year === String(currentYear) || segments.year === '') &&
    editingKeyRef.current !== 'year'

  const renderYearSegment = () => (
    <input
      ref={(el) => {
        inputRefs.current.year = el
      }}
      type="text"
      inputMode="numeric"
      className={`dt-picker-seg dt-picker-seg--year${yearIsDefault ? ' dt-picker-seg--year-default' : ''}`}
      value={segments.year}
      placeholder="ГГГГ"
      aria-label="Год (нажмите, чтобы изменить)"
      title="Нажмите, чтобы изменить год"
      maxLength={4}
      size={4}
      onChange={(e) => updateSegment('year', e.target.value)}
      onBlur={() => {
        editingKeyRef.current = null
        handleBlur()
      }}
      onKeyDown={(e) => onSegmentKeyDown('year', e)}
      onFocus={(e) => {
        editingKeyRef.current = 'year'
        e.target.select()
      }}
    />
  )

  const pickHour = (h: number) => {
    const p = parsed ?? {
      y: now.getFullYear(),
      m: now.getMonth(),
      d: now.getDate(),
      h: 0,
      min: 0,
    }
    patch(p.y, p.m, p.d, h, p.min)
  }

  const pickMin = (min: number) => {
    const p = parsed ?? {
      y: now.getFullYear(),
      m: now.getMonth(),
      d: now.getDate(),
      h: now.getHours(),
      min: 0,
    }
    patch(p.y, p.m, p.d, p.h, min)
  }

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  const shiftYear = (delta: number) => {
    setViewYear((y) => clamp(y + delta, YEAR_MIN, YEAR_MAX))
  }

  const hours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), [])
  const minutes = useMemo(() => Array.from({ length: 60 }, (_, i) => i), [])

  const onSegmentKeyDown = (key: SegmentKey, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === e.currentTarget.value.length) {
      e.preventDefault()
      focusNext(key)
      return
    }
    if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      e.preventDefault()
      focusPrev(key)
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      commitSegments(segmentsRef.current)
      focusNext(key)
      return
    }
    if (e.key === 'Backspace' && segmentsRef.current[key] === '') {
      e.preventDefault()
      focusPrev(key)
    }
  }

  const renderSegment = (key: SegmentKey, placeholder: string, aria: string) => (
    <input
      ref={(el) => {
        inputRefs.current[key] = el
      }}
      type="text"
      inputMode="numeric"
      className={`dt-picker-seg dt-picker-seg--${key}`}
      value={segments[key]}
      placeholder={placeholder}
      aria-label={aria}
      maxLength={SEGMENT_MAX[key]}
      size={SEGMENT_MAX[key]}
      onChange={(e) => updateSegment(key, e.target.value)}
      onBlur={() => {
        editingKeyRef.current = null
        handleBlur()
      }}
      onKeyDown={(e) => onSegmentKeyDown(key, e)}
      onFocus={(e) => {
        editingKeyRef.current = key
        e.target.select()
      }}
    />
  )

  return (
    <div
      ref={rootRef}
      className={`dt-picker ${open ? 'dt-picker--open' : ''} ${className}`.trim()}
      title={title}
    >
      {required && (
        <input
          type="text"
          className="dt-picker-hidden"
          value={value}
          required
          tabIndex={-1}
          aria-hidden
          onChange={() => {}}
        />
      )}

      <div className="dt-picker-field">
        <div className="dt-picker-date-part">
          {renderSegment('day', 'ДД', 'День')}
          <span className="dt-picker-dot">.</span>
          {renderSegment('month', 'ММ', 'Месяц')}
          <span className="dt-picker-dot">.</span>
          {renderYearSegment()}
        </div>
        <div className="dt-picker-time-part">
          {renderSegment('hour', 'ЧЧ', 'Часы')}
          <span className="dt-picker-colon">:</span>
          {renderSegment('minute', 'ММ', 'Минуты')}
        </div>
        <button
          type="button"
          className="dt-picker-toggle"
          aria-expanded={open}
          aria-label="Открыть календарь"
          onClick={() => setOpen((o) => !o)}
        >
          ▾
        </button>
      </div>

      {open &&
        createPortal(
          <div
            className="dt-picker-modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closePicker()
            }}
          >
            <div
              className="dt-picker-modal"
              role="dialog"
              aria-label="Выбор даты и времени"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="dt-picker-modal-head">
                <h4 className="dt-picker-modal-title">Дата и время</h4>
                <button
                  type="button"
                  className="btn-icon dt-picker-modal-close"
                  aria-label="Закрыть"
                  onClick={closePicker}
                >
                  ×
                </button>
              </div>
              <div className="dt-picker-panel">
                <div className="dt-picker-cal">
                  <div className="dt-picker-cal-head">
                    <button
                      type="button"
                      className="dt-picker-month-btn"
                      onClick={() => shiftYear(-1)}
                      aria-label="Предыдущий год"
                    >
                      «
                    </button>
                    <button
                      type="button"
                      className="dt-picker-month-btn"
                      onClick={() => shiftMonth(-1)}
                      aria-label="Предыдущий месяц"
                    >
                      ‹
                    </button>
                    <span className="dt-picker-month-label">
                      {MONTHS[viewMonth]} {viewYear}
                    </span>
                    <button
                      type="button"
                      className="dt-picker-month-btn"
                      onClick={() => shiftMonth(1)}
                      aria-label="Следующий месяц"
                    >
                      ›
                    </button>
                    <button
                      type="button"
                      className="dt-picker-month-btn"
                      onClick={() => shiftYear(1)}
                      aria-label="Следующий год"
                    >
                      »
                    </button>
                  </div>
                  <div className="dt-picker-weekdays">
                    {WEEKDAYS.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>
                  <div className="dt-picker-days">
                    {grid.map((cell, i) => {
                      const key = `${cell.y}-${cell.m}-${cell.d}`
                      const isSel = selectedKey === key
                      const isToday = todayKey === key
                      return (
                        <button
                          key={`${key}-${i}`}
                          type="button"
                          className={[
                            'dt-picker-day',
                            cell.muted && 'dt-picker-day--muted',
                            isSel && 'dt-picker-day--selected',
                            isToday && !isSel && 'dt-picker-day--today',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => pickDay(cell)}
                        >
                          {cell.d}
                        </button>
                      )
                    })}
                  </div>
                  <div className="dt-picker-cal-foot">
                    <button
                      type="button"
                      className="dt-picker-link"
                      onClick={() => {
                        onChange('')
                        const empty = valueToSegments('', smartYear)
                        setSegments(empty)
                        segmentsRef.current = empty
                        setOpen(false)
                      }}
                    >
                      Удалить
                    </button>
                    <button
                      type="button"
                      className="dt-picker-link"
                      onClick={() => {
                        const v = toLocalInputValue(new Date().toISOString())
                        onChange(v)
                        const seg = valueToSegments(v, smartYear)
                        setSegments(seg)
                        segmentsRef.current = seg
                        setOpen(false)
                      }}
                    >
                      Сегодня
                    </button>
                  </div>
                </div>
                <div className="dt-picker-time">
                  <div className="dt-picker-time-col" ref={hoursRef}>
                    {hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        data-h={h}
                        className={`dt-picker-time-item ${parsed?.h === h ? 'active' : ''}`}
                        onClick={() => pickHour(h)}
                      >
                        {pad(h)}
                      </button>
                    ))}
                  </div>
                  <div className="dt-picker-time-col" ref={minsRef}>
                    {minutes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-m={m}
                        className={`dt-picker-time-item ${parsed?.min === m ? 'active' : ''}`}
                        onClick={() => pickMin(m)}
                      >
                        {pad(m)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="dt-picker-modal-foot">
                <button type="button" className="btn btn-primary" onClick={closePicker}>
                  Готово
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
  }
)
