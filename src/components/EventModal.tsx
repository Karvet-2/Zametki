import { useEffect, useState } from 'react'
import type { Event } from '../types'
import { DateTimePicker } from './DateTimePicker'
import { fromLocalInputValue, toLocalInputValue } from '../utils'

interface Props {
  open: boolean
  initial?: Event | null
  onClose: () => void
  onSave: (data: {
    title: string
    description: string
    eventAt: string
    remindAt: string
  }) => void
}

function defaultEventAtLocal(): string {
  const d = new Date()
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0)
  return toLocalInputValue(d.toISOString())
}

export function EventModal({ open, initial, onClose, onSave }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [eventAt, setEventAt] = useState('')
  const [remindAt, setRemindAt] = useState('')

  useEffect(() => {
    if (open) {
      setTitle(initial?.title ?? '')
      setDescription(initial?.description ?? '')
      setEventAt(initial?.eventAt ? toLocalInputValue(initial.eventAt) : defaultEventAtLocal())
      setRemindAt(initial?.remindAt ? toLocalInputValue(initial.remindAt) : '')
    }
  }, [open, initial])

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !eventAt) return
    onSave({
      title: title.trim(),
      description: description.trim(),
      eventAt: fromLocalInputValue(eventAt),
      remindAt: remindAt ? fromLocalInputValue(remindAt) : '',
    })
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal event-modal" onClick={(e) => e.stopPropagation()}>
        <h3>{initial ? 'Редактировать событие' : 'Новое событие'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Название</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Релиз v2.0"
              autoFocus
              required
            />
          </div>
          <div className="form-group">
            <label>Описание</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Что произойдёт..."
            />
          </div>
          <div className="form-group">
            <label>Дата и время события</label>
            <DateTimePicker
              className="dt-picker--in-modal"
              value={eventAt}
              onChange={setEventAt}
              smartYear
              required
            />
            <p className="form-hint">Год подставляется автоматически — нажмите на него, если нужен другой</p>
          </div>
          <div className="form-group">
            <label>Когда показать напоминание</label>
            <DateTimePicker
              className="dt-picker--in-modal"
              value={remindAt}
              onChange={setRemindAt}
              smartYear
            />
            <p className="form-hint">Необязательно — оставьте пустым, если напоминание не нужно</p>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? 'Сохранить' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
