import { useEffect, useMemo, useState } from 'react'
import type { TaskStats } from '../utils'

interface Props {
  stats: TaskStats
}

const R = 52
const C = 2 * Math.PI * R

type SegmentKey = 'done' | 'active' | 'overdue'

const SEGMENT_META: Record<
  SegmentKey,
  { label: string; color: string; swatchClass: string }
> = {
  done: {
    label: 'Выполнено',
    color: 'var(--accent)',
    swatchClass: 'legend-done',
  },
  active: {
    label: 'В работе',
    color: 'var(--donut-active)',
    swatchClass: 'legend-active',
  },
  overdue: {
    label: 'Просрочено',
    color: 'var(--danger)',
    swatchClass: 'legend-overdue',
  },
}

export function TaskDonutChart({ stats }: Props) {
  const { total, completed, active, overdue, rate } = stats
  const [animate, setAnimate] = useState(false)

  useEffect(() => {
    setAnimate(false)
    const id = requestAnimationFrame(() => setAnimate(true))
    return () => cancelAnimationFrame(id)
  }, [total, completed, active, overdue])

  const arcs = useMemo(() => {
    if (total === 0) return []
    const order: { key: SegmentKey; count: number }[] = [
      { key: 'done', count: completed },
      { key: 'active', count: active },
      { key: 'overdue', count: overdue },
    ]
    let rotation = -90
    const result: {
      key: SegmentKey
      count: number
      len: number
      gap: number
      rotation: number
      pct: number
    }[] = []

    for (const { key, count } of order) {
      if (count <= 0) continue
      const len = (count / total) * C
      const pct = Math.round((count / total) * 100)
      result.push({
        key,
        count,
        len,
        gap: C - len,
        rotation,
        pct,
      })
      rotation += (len / C) * 360
    }
    return result
  }, [total, completed, active, overdue])

  return (
    <div className="task-chart task-chart-donut">
      <h3 className="task-chart-title">Общий прогресс</h3>
      <div className="task-donut-wrap">
        <svg viewBox="0 0 120 120" className="task-donut-svg" aria-hidden>
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke="var(--border)"
            strokeWidth="14"
          />
          {arcs.map((arc, index) => (
            <circle
              key={arc.key}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={SEGMENT_META[arc.key].color}
              strokeWidth="14"
              strokeLinecap="butt"
              strokeDasharray={
                animate ? `${arc.len} ${arc.gap}` : `0 ${C}`
              }
              className="task-donut-segment"
              style={{ transitionDelay: `${index * 0.12}s` }}
              transform={`rotate(${arc.rotation} 60 60)`}
            />
          ))}
        </svg>
        <div className="task-donut-center">
          <span className="task-donut-rate">{rate}%</span>
          <span className="task-donut-sub">выполнено</span>
        </div>
      </div>
      <ul className="task-donut-legend">
        {total === 0 ? (
          <li className="task-donut-legend-empty">Нет задач</li>
        ) : (
          arcs.map((arc) => {
            const meta = SEGMENT_META[arc.key]
            return (
              <li key={arc.key}>
                <span className={`legend-swatch ${meta.swatchClass}`} />
                {meta.label}: {arc.count}{' '}
                <span className="task-donut-legend-pct">({arc.pct}%)</span>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
