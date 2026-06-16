import React, { useCallback, useEffect, useMemo, useState } from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'
import type { AppData } from './types'
import {
  collectAllEvents,
  daysUntilAutoDelete,
  filterEventsByStatus,
  formatDeleteInDays,
  formatEventDate,
  formatEventTime,
  getEventTimeStatus,
  normalizeData,
  removeEventFromData,
  type EventTimeFilter,
  type SearchEventHit,
} from './utils'
import { EventCountdown } from './components/EventCountdown'

function SidePanelApp() {
  const [data, setData] = useState<AppData | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [statusFilter, setStatusFilter] = useState<EventTimeFilter>('all')
  const [completingId, setCompletingId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const raw = await window.api.loadData()
    setData(normalizeData(raw))
  }, [])

  const syncBodyClass = useCallback((open: boolean) => {
    document.documentElement.classList.toggle('sidebar-collapsed', !open)
    document.documentElement.classList.toggle('sidebar-expanded', open)
    document.body.classList.add('sidebar-body')
    document.body.classList.toggle('sidebar-collapsed', !open)
    document.body.classList.toggle('sidebar-expanded', open)
  }, [])

  useEffect(() => {
    void refresh().then(() => {
      void window.api.getSidePanelExpanded?.().then((open) => {
        if (typeof open === 'boolean') syncBodyClass(open)
      })
    })
    const unsubData = window.api.onDataChanged?.(() => void refresh())
    const unsubPanel = window.api.onSidePanelExpanded?.((open) => {
      setExpanded(open)
      syncBodyClass(open)
    })
    const id = setInterval(() => void refresh(), 30_000)
    return () => {
      document.documentElement.classList.remove('sidebar-collapsed', 'sidebar-expanded')
      document.body.classList.remove(
        'sidebar-body',
        'sidebar-collapsed',
        'sidebar-expanded'
      )
      unsubData?.()
      unsubPanel?.()
      clearInterval(id)
    }
  }, [refresh, syncBodyClass])

  const toggle = () => {
    const next = !expanded
    setExpanded(next)
    document.body.classList.toggle('sidebar-collapsed', !next)
    document.body.classList.toggle('sidebar-expanded', next)
    void window.api.setSidePanelExpanded?.(next)
  }

  const openMain = () => window.api.showMainApp?.()

  const finishEvent = async (hit: SearchEventHit) => {
    if (!data || completingId) return
    setCompletingId(hit.event.id)
    try {
      const next = normalizeData(
        removeEventFromData(
          data,
          hit.categoryId,
          hit.subcategoryId,
          hit.event.id
        )
      )
      await window.api.saveData(next)
      setData(next)
    } finally {
      setCompletingId(null)
    }
  }

  const allHits = useMemo(
    () => (data ? collectAllEvents(data) : []),
    [data]
  )

  const displayHits = useMemo(
    () => filterEventsByStatus(allHits, statusFilter),
    [allHits, statusFilter]
  )

  const activeCount = useMemo(
    () => filterEventsByStatus(allHits, 'upcoming').length,
    [allHits]
  )

  const renderStatusFilter = () => (
    <div className="events-filter side-panel-filter" role="group" aria-label="Фильтр">
      <span className="events-filter-label">Фильтр:</span>
      {(
        [
          { value: 'all' as const, label: 'Все' },
          { value: 'upcoming' as const, label: 'Активные' },
          { value: 'past' as const, label: 'Прошедшие' },
          { value: 'pinned' as const, label: '📌' },
        ] as const
      ).map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`events-filter-btn ${statusFilter === value ? 'active' : ''}`}
          onClick={() => setStatusFilter(value)}
        >
          {label}
        </button>
      ))}
    </div>
  )

  if (!expanded) {
    return (
      <div className="side-panel-fab-host">
        <button
          type="button"
          className="side-panel-fab"
          onClick={toggle}
          title="Показать события"
          aria-expanded={false}
        >
          <span className="side-panel-fab-arrow" aria-hidden />
          {activeCount > 0 && (
            <span className="side-panel-fab-badge">
              {activeCount > 9 ? '9+' : activeCount}
            </span>
          )}
        </button>
      </div>
    )
  }

  return (
    <div className="side-panel-shell is-expanded">
      <div className="side-panel">
        {!data ? (
          <div className="side-panel-empty">Загрузка…</div>
        ) : (
          <>
            <header className="side-panel-header">
              <div>
                <h1 className="side-panel-title">Zametki</h1>
                <p className="side-panel-sub">
                  Показано: {displayHits.length}
                  {statusFilter !== 'all' &&
                    ` (${statusFilter === 'upcoming' ? 'активные' : 'прошедшие'})`}
                </p>
              </div>
              <div className="side-panel-header-actions">
                <button
                  type="button"
                  className="side-panel-fab side-panel-fab--small"
                  onClick={toggle}
                  title="Свернуть"
                  aria-expanded
                >
                  <span className="side-panel-fab-icon" aria-hidden>
                    ✕
                  </span>
                </button>
                <button
                  type="button"
                  className="side-panel-open-btn"
                  onClick={openMain}
                  title="Открыть приложение"
                >
                  ⊞
                </button>
              </div>
            </header>
            <div className="side-panel-toolbar">{renderStatusFilter()}</div>
            <div className="side-panel-list">
              {displayHits.length === 0 ? (
                <p className="side-panel-empty">
                  {allHits.length === 0
                    ? 'Нет событий'
                    : 'Нет событий с выбранным фильтром'}
                </p>
              ) : (
                displayHits.map((hit) => {
                  const status = getEventTimeStatus(hit.event.eventAt)
                  const statusClass =
                    status === 'upcoming'
                      ? 'event-upcoming'
                      : status === 'past'
                        ? 'event-past'
                        : ''
                  return (
                    <article
                      key={hit.event.id}
                      className={`side-panel-item ${statusClass}`}
                    >
                      {hit.event.pinned && (
                        <span className="side-panel-pin" title="Закреплено">
                          📌
                        </span>
                      )}
                      <h2 className="side-panel-item-title">{hit.event.title}</h2>
                      <p className="side-panel-item-path">
                        {hit.categoryName} → {hit.subcategoryName}
                      </p>
                      <div className="side-panel-item-schedule">
                        {status === 'upcoming' && (
                          <EventCountdown eventAt={hit.event.eventAt} />
                        )}
                        {status === 'past' && (() => {
                          const deleteIn = daysUntilAutoDelete(hit.event.eventAt)
                          return deleteIn !== null ? (
                            <p className="side-panel-delete-hint">
                              Удалится через {formatDeleteInDays(deleteIn)}
                            </p>
                          ) : null
                        })()}
                        <div className="side-panel-item-datetime">
                          <div className="side-panel-item-when">
                            <time className="side-panel-item-date" dateTime={hit.event.eventAt}>
                              {formatEventDate(hit.event.eventAt)}
                            </time>
                            <time className="side-panel-item-time" dateTime={hit.event.eventAt}>
                              {formatEventTime(hit.event.eventAt)}
                            </time>
                          </div>
                          {status && (
                            <button
                              type="button"
                              className="side-panel-complete-btn"
                              onClick={() => void finishEvent(hit)}
                              disabled={completingId === hit.event.id}
                              title="Удалить событие из списка"
                            >
                              Завершить
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SidePanelApp />
  </React.StrictMode>
)
