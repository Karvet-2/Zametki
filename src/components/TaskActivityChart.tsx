import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { Task, TaskLifetime } from '../types'

import {

  formatWeekRangeLabel,

  getCalendarWeekKey,

  getTaskActivityPoints,

  shiftWeekKey,

  type TaskActivityPeriod,

  type TaskDayPoint,

} from '../utils'



interface Props {
  tasks: Task[]
  taskLifetime?: TaskLifetime | null
}



const PERIOD_LABELS: Record<TaskActivityPeriod, string> = {

  week: 'Неделя',

  month: 'Месяц',

  year: 'Год',

}



const MONTH_NAMES = [

  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',

  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',

]



const CHART_H = 128

const PAD_TOP = 14

const PAD_BOTTOM = 10

const MONTH_COL_W = 34
const CHART_Y_MAX = 12
const CHART_Y_TICKS = [3, 6, 9, 12] as const
const Y_AXIS_W = 26

function countToPlotY(count: number, plotH: number) {
  const v = Math.max(0, Math.min(count, CHART_Y_MAX))
  return PAD_TOP + plotH * (1 - v / CHART_Y_MAX)
}

function ActivityLineChart({
  points,
  period,
}: {
  points: TaskDayPoint[]
  period: TaskActivityPeriod
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [fluidW, setFluidW] = useState(0)
  const isMonth = period === 'month'
  const n = Math.max(points.length, 1)

  const measurePlotWidth = useCallback(() => {
    const root = wrapRef.current
    if (!root) return
    setFluidW(Math.max(1, root.clientWidth - Y_AXIS_W - 4))
  }, [])

  useLayoutEffect(() => {
    if (isMonth) return
    measurePlotWidth()
  }, [isMonth, period, n, measurePlotWidth])

  useEffect(() => {
    if (isMonth) return
    const root = wrapRef.current
    if (!root) return
    const ro = new ResizeObserver(measurePlotWidth)
    ro.observe(root)
    return () => ro.disconnect()
  }, [isMonth, period, measurePlotWidth])

  const chartW = isMonth ? n * MONTH_COL_W : Math.max(fluidW, 1)
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM
  const colW = chartW / n
  const baseY = PAD_TOP + plotH

  const coords = points.map((p, i) => ({
    x: (i + 0.5) * colW,
    y: countToPlotY(p.count, plotH),
    ...p,
  }))

  const labelClass =
    period === 'week'
      ? 'task-activity-labels task-activity-labels--week'
      : period === 'month'
        ? 'task-activity-labels task-activity-labels--month'
        : 'task-activity-labels task-activity-labels--year'

  const yAxis = (
    <div className="task-activity-y-axis" style={{ width: Y_AXIS_W, height: CHART_H }}>
      {[...CHART_Y_TICKS].reverse().map((tick) => (
        <span
          key={tick}
          className="task-activity-y-label"
          style={{ top: countToPlotY(tick, plotH) }}
        >
          {tick}
        </span>
      ))}
    </div>
  )

  const plotContent = (
    <div
      className="task-activity-chart-inner"
      style={{ width: isMonth ? chartW : '100%', ['--chart-cols' as string]: String(n) }}
    >
      <svg
        width={chartW}
        height={CHART_H}
        viewBox={`0 0 ${chartW} ${CHART_H}`}
        className="task-activity-chart-svg task-activity-chart-svg--animated"
        aria-hidden
      >
        {CHART_Y_TICKS.map((tick) => {
          const y = countToPlotY(tick, plotH)
          return (
            <line
              key={tick}
              x1={0}
              x2={chartW}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeWidth={1}
              strokeDasharray="5 6"
            />
          )
        })}
        {coords.map((c) => {
          const h = Math.max(0, baseY - c.y)
          return (
            <rect
              key={`area-${c.key}`}
              className="task-activity-area-col"
              x={c.x - colW / 2}
              y={c.y}
              width={colW}
              height={h}
              rx={2}
            />
          )
        })}
        {coords.map((c, i) => {
          if (i === 0) return null
          const prev = coords[i - 1]
          return (
            <line
              key={`seg-${c.key}`}
              className="task-activity-line-seg"
              x1={prev.x}
              y1={prev.y}
              x2={c.x}
              y2={c.y}
            />
          )
        })}
        {coords.map((c) => (
          <g
            key={c.key}
            className={`task-activity-dot-group${c.count > 0 && c.count <= CHART_Y_MAX ? ' task-activity-dot-group--on' : ''}${c.count > CHART_Y_MAX ? ' task-activity-dot-group--overflow' : ''}`}
            style={{ transform: `translate(${c.x}px, ${c.y}px)` }}
          >
            <circle className="task-activity-dot-fill" cx={0} cy={0} r={5} />
            <circle className="task-activity-dot-ring" cx={0} cy={0} r={7.5} />
          </g>
        ))}
      </svg>
      <div className={labelClass}>
        {points.map((p) => (
          <span key={p.key} className="task-line-label">
            <span className="task-line-label-main">{p.label}</span>
            {period === 'week' && p.subLabel && (
              <span className="task-line-label-sub">{p.subLabel}</span>
            )}
            {period === 'week' && p.count > 0 && <em>{p.count}</em>}
          </span>
        ))}
      </div>
    </div>
  )

  return (
    <div
      ref={wrapRef}
      className={`task-activity-chart-body${isMonth ? ' task-activity-chart-body--month' : ''}`}
    >
      <div className="task-activity-chart-row">
        {yAxis}
        <div className="task-activity-chart-plot">
          {isMonth ? <div className="task-activity-scroll">{plotContent}</div> : plotContent}
        </div>
      </div>
    </div>
  )
}

export function TaskActivityChart({ tasks, taskLifetime }: Props) {

  const now = new Date()

  const [period, setPeriod] = useState<TaskActivityPeriod>('week')

  const [weekKey, setWeekKey] = useState(() => getCalendarWeekKey())

  const [month, setMonth] = useState(now.getMonth())

  const [year, setYear] = useState(now.getFullYear())



  useEffect(() => {

    if (period !== 'week') return

    const sync = () => {

      const next = getCalendarWeekKey()

      setWeekKey((prev) => (prev !== next ? next : prev))

    }

    sync()

    const timer = window.setInterval(sync, 60_000)

    const onVisible = () => {

      if (document.visibilityState === 'visible') sync()

    }

    document.addEventListener('visibilitychange', onVisible)

    return () => {

      clearInterval(timer)

      document.removeEventListener('visibilitychange', onVisible)

    }

  }, [period])



  const points = useMemo(

    () =>
      getTaskActivityPoints(tasks, period, { weekKey, year, month }, taskLifetime),

    [tasks, period, weekKey, year, month, taskLifetime]

  )



  const chartTitle = useMemo(() => {

    if (period === 'week') {

      return `Выполнено · пн–вс (${formatWeekRangeLabel(weekKey)})`

    }

    if (period === 'month') {

      return `Выполнено · ${MONTH_NAMES[month]} ${year}`

    }

    return `Выполнено · ${year} год`

  }, [period, weekKey, month, year])



  const yearOptions = useMemo(() => {

    const y = now.getFullYear()

    return [y - 2, y - 1, y, y + 1]

  }, [now])



  const isCurrentWeek = weekKey === getCalendarWeekKey()



  return (

    <div className="task-chart task-chart-line task-chart-activity">

      <h3 className="task-chart-title">{chartTitle}</h3>



      <div className="task-activity-toolbar">

        <div className="task-activity-periods" role="tablist">

          {(Object.keys(PERIOD_LABELS) as TaskActivityPeriod[]).map((p) => (

            <button

              key={p}

              type="button"

              role="tab"

              aria-selected={period === p}

              className={`task-activity-period-btn ${period === p ? 'active' : ''}`}

              onClick={() => setPeriod(p)}

            >

              {PERIOD_LABELS[p]}

            </button>

          ))}

        </div>



        {period === 'week' && (

          <div className="task-activity-week-nav">

            <button

              type="button"

              className="btn-icon task-activity-nav-btn"

              title="Предыдущая неделя"

              onClick={() => setWeekKey((k) => shiftWeekKey(k, -1))}

            >

              ‹

            </button>

            <span className="task-activity-range">{formatWeekRangeLabel(weekKey)}</span>

            <button

              type="button"

              className="btn-icon task-activity-nav-btn"

              title="Следующая неделя"

              onClick={() => setWeekKey((k) => shiftWeekKey(k, 1))}

            >

              ›

            </button>

            {!isCurrentWeek && (

              <button

                type="button"

                className="btn btn-ghost task-activity-today-btn"

                onClick={() => setWeekKey(getCalendarWeekKey())}

              >

                Сейчас

              </button>

            )}

          </div>

        )}



        {(period === 'month' || period === 'year') && (

          <div className="task-activity-date-filters">

            {period === 'month' && (

              <select

                className="task-activity-select"

                value={month}

                onChange={(e) => setMonth(Number(e.target.value))}

                aria-label="Месяц"

              >

                {MONTH_NAMES.map((name, i) => (

                  <option key={name} value={i}>

                    {name}

                  </option>

                ))}

              </select>

            )}

            <select

              className="task-activity-select"

              value={year}

              onChange={(e) => setYear(Number(e.target.value))}

              aria-label="Год"

            >

              {yearOptions.map((y) => (

                <option key={y} value={y}>

                  {y}

                </option>

              ))}

            </select>

          </div>

        )}

      </div>



      <ActivityLineChart points={points} period={period} />

    </div>

  )

}


