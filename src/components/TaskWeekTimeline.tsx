import { Fragment, useEffect, useMemo, useState } from 'react'
import type { Task } from '../types'
import {
  formatDateTime,
  getCalendarWeekKey,
  getTaskTimelineAt,
  getWeekDayColumns,
  groupTasksIntoTimelineSlots,
  timelineHourTopPercent,
  TIMELINE_HOURS,
  type WeekDayColumn,
} from '../utils'

const HOUR_LABELS = [0, 3, 6, 9, 12, 15, 18, 21, 24]
const EMBED_EDGE_PAD = 5

type TimelineSelection =
  | { type: 'slot'; dayKey: string; slotKey: string }
  | { type: 'day'; dayKey: string }
  | null

interface Props {
  tasks: Task[]
  embedded?: boolean
}

export function TaskWeekTimeline({ tasks, embedded }: Props) {
  const [weekKey, setWeekKey] = useState(() => getCalendarWeekKey())
  const [selection, setSelection] = useState<TimelineSelection>(null)

  useEffect(() => {
    const syncWeek = () => {
      const next = getCalendarWeekKey()
      setWeekKey((prev) => (prev !== next ? next : prev))
    }
    syncWeek()
    const timer = window.setInterval(syncWeek, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncWeek()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    setSelection(null)
  }, [weekKey])

  const days = useMemo(() => getWeekDayColumns(), [weekKey])
  const edgePad = embedded ? EMBED_EDGE_PAD : 0
  const topFor = (hour: number) => timelineHourTopPercent(hour, edgePad)

  const slotsByDay = useMemo(() => {
    return days.map((day) => {
      const dayTasks = tasks.filter((t) => {
        const ms = new Date(getTaskTimelineAt(t)).getTime()
        return ms >= day.dayStart && ms < day.dayEnd
      })
      return groupTasksIntoTimelineSlots(dayTasks, day.key, edgePad)
    })
  }, [days, tasks, edgePad])

  const dayByKey = useMemo(
    () => new Map(days.map((d) => [d.key, d])),
    [days]
  )

  const selectedTasks = useMemo((): Task[] => {
    if (!selection) return []
    if (selection.type === 'day') {
      const day = dayByKey.get(selection.dayKey)
      if (!day) return []
      return tasks.filter((t) => {
        const ms = new Date(getTaskTimelineAt(t)).getTime()
        return ms >= day.dayStart && ms < day.dayEnd
      })
    }
    for (const slots of slotsByDay) {
      const slot = slots.find((s) => s.slotKey === selection.slotKey)
      if (slot) return slot.tasks
    }
    return []
  }, [selection, tasks, dayByKey, slotsByDay])

  const sortedSelectedTasks = useMemo(
    () =>
      [...selectedTasks].sort(
        (a, b) =>
          new Date(getTaskTimelineAt(a)).getTime() -
          new Date(getTaskTimelineAt(b)).getTime()
      ),
    [selectedTasks]
  )

  const detailTitle = useMemo(() => {
    if (!selection) return null
    const day = dayByKey.get(selection.dayKey)
    if (!day) return null
    if (selection.type === 'day') {
      return `${day.weekday}, ${day.dateLabel} — все задачи`
    }
    const slot = slotsByDay
      .flat()
      .find((s) => s.slotKey === selection.slotKey)
    return `${day.weekday}, ${day.dateLabel} — ${slot?.timeLabel ?? ''}`
  }, [selection, dayByKey, slotsByDay])

  const toggleDay = (dayKey: string) => {
    setSelection((prev) =>
      prev?.type === 'day' && prev.dayKey === dayKey ? null : { type: 'day', dayKey }
    )
  }

  const toggleSlot = (dayKey: string, slotKey: string) => {
    setSelection((prev) =>
      prev?.type === 'slot' && prev.slotKey === slotKey
        ? null
        : { type: 'slot', dayKey, slotKey }
    )
  }

  const isDaySelected = (dayKey: string) =>
    selection?.type === 'day' && selection.dayKey === dayKey

  const isSlotSelected = (slotKey: string) =>
    selection?.type === 'slot' && selection.slotKey === slotKey

  const slotHasDone = (slotTasks: Task[]) => slotTasks.every((t) => t.completed)
  const slotHasPending = (slotTasks: Task[]) => slotTasks.some((t) => !t.completed)

  return (
    <div
      className={`task-week-timeline ${embedded ? 'task-week-timeline--embed' : 'task-chart task-week-timeline'}`}
    >
      <h3 className="task-chart-title">Неделя по времени</h3>
      <p className="task-week-timeline-hint">
        Пн–вс текущей недели. В ячейке часа — сумма задач (20:20 и 20:35 → один блок 20:00–21:00).
        Нажмите блок или день — список внизу.
      </p>

      <div className="week-timeline-scroll">
        <div className="week-timeline-grid week-timeline-grid--split">
          <div className="week-timeline-corner" aria-hidden />
          {days.map((day, dayIndex) => (
            <DayColumn
              key={day.key}
              day={day}
              col={dayIndex + 2}
              slots={slotsByDay[dayIndex]}
              topFor={topFor}
              daySelected={isDaySelected(day.key)}
              isSlotSelected={isSlotSelected}
              onDayClick={() => toggleDay(day.key)}
              onSlotClick={(slotKey) => toggleSlot(day.key, slotKey)}
              slotHasDone={slotHasDone}
              slotHasPending={slotHasPending}
            />
          ))}
          <div className="week-time-axis" aria-hidden>
            {HOUR_LABELS.map((h) => (
              <span
                key={h}
                className={`week-time-label${h === 0 ? ' week-time-label--start' : ''}${h === 24 ? ' week-time-label--end' : ''}`}
                style={{ top: `${topFor(h)}%` }}
              >
                {String(h).padStart(2, '0')}:00
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="week-timeline-detail" aria-live="polite">
        {!selection ? (
          <p className="week-timeline-detail-empty">
            Нажмите заголовок дня или блок с задачами на графике
          </p>
        ) : selectedTasks.length === 0 ? (
          <p className="week-timeline-detail-empty">Нет задач для этого выбора</p>
        ) : (
          <>
            <h4 className="week-timeline-detail-title">{detailTitle}</h4>
            <ul className="week-timeline-detail-list">
              {sortedSelectedTasks.map((task) => (
                <li
                  key={task.id}
                  className={`week-timeline-detail-card ${task.completed ? 'week-timeline-detail-card--done' : ''}`}
                >
                  <span className="week-timeline-detail-card-title">{task.title}</span>
                  {task.description.trim() ? (
                    <p className="week-timeline-detail-card-desc">{task.description}</p>
                  ) : null}
                  <time className="week-timeline-detail-card-time">
                    {formatDateTime(getTaskTimelineAt(task))}
                  </time>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

function DayColumn({
  day,
  col,
  slots,
  topFor,
  daySelected,
  isSlotSelected,
  onDayClick,
  onSlotClick,
  slotHasDone,
  slotHasPending,
}: {
  day: WeekDayColumn
  col: number
  slots: ReturnType<typeof groupTasksIntoTimelineSlots>
  topFor: (h: number) => number
  daySelected: boolean
  isSlotSelected: (slotKey: string) => boolean
  onDayClick: () => void
  onSlotClick: (slotKey: string) => void
  slotHasDone: (tasks: Task[]) => boolean
  slotHasPending: (tasks: Task[]) => boolean
}) {
  const today = day.isToday ? ' week-day-cell--today' : ''
  const headSelected = daySelected ? ' week-day-head--selected' : ''

  return (
    <Fragment>
      <button
        type="button"
        className={`week-day-head week-day-head--btn${today}${headSelected}`}
        style={{ gridColumn: col }}
        onClick={onDayClick}
        title="Все задачи этого дня"
      >
        <span className="week-day-weekday">{day.weekday}</span>
        <span className="week-day-date">{day.dateLabel}</span>
      </button>
      <div className={`week-day-body${today}`} style={{ gridColumn: col }}>
        {Array.from({ length: TIMELINE_HOURS }, (_, h) => (
          <div
            key={h}
            className="week-hour-line"
            style={{ top: `${topFor(h)}%` }}
          />
        ))}
        <div
          className="week-midnight week-midnight--start"
          style={{ top: `${topFor(0)}%` }}
          title="00:00"
        />
        <div
          className="week-midnight week-midnight--end"
          style={{ top: `${topFor(24)}%` }}
          title="24:00"
        />
        {slots.map((slot) => {
          const count = slot.tasks.length
          const done = slotHasDone(slot.tasks)
          const pending = slotHasPending(slot.tasks)
          const selected = isSlotSelected(slot.slotKey)
          return (
            <button
              key={slot.slotKey}
              type="button"
              className={[
                'week-timeline-block',
                'week-timeline-block--count',
                done && !pending ? 'week-timeline-block--done' : '',
                pending ? 'week-timeline-block--pending' : '',
                selected ? 'week-timeline-block--selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                top: `${slot.topPercent}%`,
                height: `${slot.heightPercent}%`,
              }}
              title={`${count} задач · ${slot.timeLabel}`}
              onClick={() => onSlotClick(slot.slotKey)}
            >
              <span className="week-timeline-block-count">{count}</span>
            </button>
          )
        })}
      </div>
    </Fragment>
  )
}
