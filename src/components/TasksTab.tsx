import { useMemo, useRef, useState } from 'react'
import { v4 as uuid } from 'uuid'
import type { AppData, Task } from '../types'
import {
  formatDateTime,
  getTaskStats,
  isTaskOverdue,
  normalizeTaskLifetime,
  sortTasks,
} from '../utils'
import { TaskDonutChart } from './TaskDonutChart'
import { TaskActivityChart } from './TaskActivityChart'
import { TaskWeekTimeline } from './TaskWeekTimeline'
import { DateTimePicker, type DateTimePickerHandle } from './DateTimePicker'
import { fromLocalInputValue } from '../utils'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
}

export function TasksTab({ data, onChange }: Props) {
  const tasks = data.tasks ?? []
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [scheduledLocal, setScheduledLocal] = useState('')
  const datePickerRef = useRef<DateTimePickerHandle>(null)

  const stats = useMemo(
    () => getTaskStats(tasks, data.taskLifetime),
    [tasks, data.taskLifetime]
  )
  const sorted = useMemo(() => sortTasks(tasks), [tasks])

  const updateTasks = (next: Task[], lifetime = data.taskLifetime) => {
    onChange({ ...data, tasks: next, taskLifetime: lifetime })
  }

  const addTask = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    const scheduled = datePickerRef.current?.flushCommit() ?? scheduledLocal
    const task: Task = {
      id: uuid(),
      title: t,
      description: description.trim(),
      scheduledAt: scheduled ? fromLocalInputValue(scheduled) : null,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    }
    updateTasks([...tasks, task])
    setTitle('')
    setDescription('')
    setScheduledLocal('')
  }

  const toggleComplete = (id: string) => {
    const life = normalizeTaskLifetime(data.taskLifetime)
    let completedDelta = 0
    const nextTasks = tasks.map((t) => {
      if (t.id !== id) return t
      if (t.completed) {
        completedDelta = -1
        return { ...t, completed: false, completedAt: null }
      }
      completedDelta = 1
      return {
        ...t,
        completed: true,
        completedAt: new Date().toISOString(),
      }
    })
    updateTasks(nextTasks, {
      ...life,
      completedCount: Math.max(0, life.completedCount + completedDelta),
    })
  }

  const removeTask = (id: string) => {
    const task = tasks.find((t) => t.id === id)
    const life = normalizeTaskLifetime(data.taskLifetime)
    const overdueRemoved =
      task && !task.completed && isTaskOverdue(task) ? 1 : 0
    const completionHistory = [...(life.completionHistory ?? [])]
    if (task?.completed && task.completedAt) {
      completionHistory.push(task.completedAt)
    }
    updateTasks(
      tasks.filter((t) => t.id !== id),
      {
        ...life,
        overdueRemovedCount: life.overdueRemovedCount + overdueRemoved,
        completionHistory,
      }
    )
  }

  return (
    <div className="tasks-layout">
      <aside className="tasks-charts-panel">
        <p className="tasks-intro">
          Задачи и наглядная статистика: круговая диаграмма — доля выполненного,
          линейный график — сколько задач закрыто (неделя пн–вс, месяц или год).
        </p>
        <TaskDonutChart stats={stats} />
        <TaskActivityChart tasks={tasks} taskLifetime={data.taskLifetime} />
        <div className="tasks-stats-row">
          <div className="tasks-stat-card">
            <span className="tasks-stat-value">{tasks.length}</span>
            <span className="tasks-stat-label">в списке</span>
          </div>
          <div className="tasks-stat-card">
            <span className="tasks-stat-value">{stats.completed}</span>
            <span className="tasks-stat-label">готово</span>
          </div>
          <div className="tasks-stat-card">
            <span className="tasks-stat-value">{stats.active}</span>
            <span className="tasks-stat-label">в работе</span>
          </div>
          <div className="tasks-stat-card tasks-stat-card--warn">
            <span className="tasks-stat-value">{stats.overdue}</span>
            <span className="tasks-stat-label">просрочено</span>
          </div>
        </div>
      </aside>

      <section className="tasks-main-panel">
        <header className="tasks-main-header">
          <h1>Задачи</h1>
          <p className="tasks-main-sub">
            Отмечайте выполненные — графики обновятся автоматически
          </p>
        </header>

        <form className="tasks-add-form" onSubmit={addTask}>
          <input
            type="text"
            className="tasks-input tasks-input-title"
            placeholder="Название задачи"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="text"
            className="tasks-input tasks-input-desc"
            placeholder="Описание (необязательно)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <DateTimePicker
            ref={datePickerRef}
            className="tasks-input-when"
            title="Время на графике недели"
            value={scheduledLocal}
            onChange={setScheduledLocal}
            placeholder="Дата и время"
          />
          <button type="submit" className="btn btn-primary">
            + Добавить
          </button>
        </form>

        <div className="tasks-main-body">
          <div className="tasks-list">
          {sorted.length === 0 ? (
            <p className="tasks-empty">
              Пока нет задач. Добавьте первую — она появится в списке и на графиках.
            </p>
          ) : (
            sorted.map((task) => (
              <article
                key={task.id}
                className={`task-row ${task.completed ? 'task-row--done' : ''}`}
              >
                <label className="task-check-wrap">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleComplete(task.id)}
                  />
                  <span className="task-check-ui" />
                </label>
                <div className="task-row-body">
                  <h2 className="task-row-title">{task.title}</h2>
                  {task.description && (
                    <p className="task-row-desc">{task.description}</p>
                  )}
                  {(task.scheduledAt || task.completedAt) && (
                    <time className="task-row-time">
                      {task.scheduledAt &&
                        `На графике: ${formatDateTime(task.scheduledAt)}`}
                      {task.scheduledAt && task.completedAt && ' · '}
                      {task.completedAt &&
                        `Выполнено: ${formatDateTime(task.completedAt)}`}
                    </time>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-icon btn-danger"
                  title="Удалить"
                  onClick={() => removeTask(task.id)}
                >
                  ×
                </button>
              </article>
            ))
          )}
          </div>

          <div className="tasks-timeline-embed">
            <TaskWeekTimeline tasks={tasks} embedded />
          </div>
        </div>
      </section>
    </div>
  )
}
