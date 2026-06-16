import { useEffect, useState, type CSSProperties } from 'react'
import type { QuestTask } from '../types'
import '../quest-modal.css'

export type { QuestTask }

export interface QuestModalProps {
  open: boolean
  onClose: () => void
  /** fullscreen — демо с затемнением; windowed — окно поверх рабочего стола */
  mode?: 'fullscreen' | 'windowed'
  headerTitle?: string
  subtitle?: string
  goalLabel?: string
  tasks?: QuestTask[]
  onFinish?: () => void
  finishLabel?: string
  /** Анимация QUEST COMPLETE (завершение события) */
  completing?: boolean
  /** Сворачивание без завершения */
  dismissing?: boolean
}

export function QuestModal({
  open,
  onClose,
  mode = 'fullscreen',
  headerTitle = 'QUEST INFO',
  subtitle = '[Daily Quest: Strength Training has arrived.]',
  goalLabel = 'GOAL',
  tasks = [],
  onFinish,
  finishLabel = 'Завершить',
  completing = false,
  dismissing = false,
}: QuestModalProps) {
  const [localTasks, setLocalTasks] = useState(tasks)

  useEffect(() => {
    if (open) setLocalTasks(tasks)
  }, [open, tasks])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const shellClass =
    mode === 'windowed' ? 'quest-window-shell' : 'quest-overlay'

  const modal = (
    <div
      className={`quest-modal ${mode === 'windowed' ? 'quest-modal--windowed' : ''}${completing ? ' quest-modal--completing' : ''}${dismissing ? ' quest-modal--dismissing' : ''}${completing && mode === 'windowed' ? ' quest-modal--windowed-unfold-done' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-modal-title"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="quest-modal-glow" aria-hidden />
      {completing && (
        <div className="quest-complete-overlay" aria-live="polite">
          <div className="quest-complete-flash" aria-hidden />
          <div className="quest-complete-scan" aria-hidden />
          <div className="quest-complete-ring" aria-hidden />
          <div className="quest-complete-burst" aria-hidden>
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={i}
                className="quest-complete-spark"
                style={{ '--spark-i': i } as CSSProperties}
              />
            ))}
          </div>
          <p className="quest-complete-title">
            <span className="quest-complete-title-text">QUEST COMPLETE</span>
          </p>
          <p className="quest-complete-sub">Событие завершено</p>
          <div className="quest-complete-exp" aria-hidden>
            <span className="quest-complete-exp-label">CLEAR</span>
            <span className="quest-complete-exp-bar">
              <span className="quest-complete-exp-fill" />
            </span>
          </div>
        </div>
      )}
      <svg className="quest-frame-svg" viewBox="0 0 420 520" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="questLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5ee7ff" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#7af0ff" stopOpacity="1" />
            <stop offset="100%" stopColor="#3cc8e8" stopOpacity="0.4" />
          </linearGradient>
          <filter id="questGlow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="18" y="14" width="384" height="492" fill="none" stroke="url(#questLineGrad)" strokeWidth="1.2" filter="url(#questGlow)" opacity="0.55" />
        <path d="M18 14 H80 M18 14 V48 M402 14 H340 M402 14 V48 M18 506 H80 M18 506 V472 M402 506 H340 M402 506 V472" stroke="#7af0ff" strokeWidth="2" filter="url(#questGlow)" />
        {[28, 52, 88, 120, 156, 188, 224, 260, 296, 332, 368, 404, 440, 476].map((y) => (
          <line key={`l-${y}`} x1="8" y1={y} x2="18" y2={y} stroke="#7af0ff" strokeWidth="1.5" opacity={0.35 + (y % 60) / 120} />
        ))}
        {[28, 52, 88, 120, 156, 188, 224, 260, 296, 332, 368, 404, 440, 476].map((y) => (
          <line key={`r-${y}`} x1="402" y1={y} x2="412" y2={y} stroke="#7af0ff" strokeWidth="1.5" opacity={0.35 + (y % 60) / 120} />
        ))}
        {[60, 120, 180, 240, 300, 360].map((x) => (
          <line key={`t-${x}`} x1={x} y1="6" x2={x} y2="14" stroke="#7af0ff" strokeWidth="1.2" opacity="0.6" />
        ))}
        {[60, 120, 180, 240, 300, 360].map((x) => (
          <line key={`b-${x}`} x1={x} y1="506" x2={x} y2="514" stroke="#7af0ff" strokeWidth="1.2" opacity="0.6" />
        ))}
      </svg>

      <div className="quest-modal-inner">
        <header className={`quest-header${mode === 'windowed' ? ' quest-header--drag' : ''}`}>
          <span className="quest-alert" aria-hidden>
            !
          </span>
          <h1 id="quest-modal-title" className="quest-header-title">
            {headerTitle}
          </h1>
        </header>

        <p className="quest-subtitle">{subtitle}</p>

        <section className="quest-goal">
          <h2 className="quest-goal-label">{goalLabel}</h2>
          <ul className="quest-task-list">
            {localTasks.map((task, i) => (
              <li
                key={task.id}
                className={`quest-task-row${completing ? ' quest-task-row--done' : ''}`}
                style={completing ? ({ '--task-i': i } as CSSProperties) : undefined}
              >
                <span className="quest-task-name">{task.label}</span>
                {task.progress ? (
                  <span className="quest-task-progress">[{task.progress}]</span>
                ) : (
                  <span className="quest-task-progress quest-task-progress--empty" />
                )}
              </li>
            ))}
          </ul>
        </section>

        <footer className="quest-footer">
          {onFinish && (
            <button type="button" className="quest-finish-btn" onClick={onFinish}>
              {finishLabel}
            </button>
          )}
          <button type="button" className="quest-close-btn" onClick={onClose}>
            Закрыть
          </button>
        </footer>
      </div>

      <div className="quest-particles" aria-hidden>
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} className="quest-particle" style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
    </div>
  )

  if (mode === 'windowed') {
    return <div className={shellClass}>{modal}</div>
  }

  return (
    <div className={shellClass} onClick={onClose}>
      {modal}
    </div>
  )
}
