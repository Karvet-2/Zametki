import { useCallback, useMemo, useState } from 'react'
import { v4 as uuid } from 'uuid'
import type { AppData, Category, Event, Subcategory } from '../types'
import {
  collectAllEvents,
  daysUntilAutoDelete,
  filterEventsByStatus,
  formatDateTime,
  formatDeleteInDays,
  getEventTimeStatus,
  searchEvents,
  sortEventHitsByPinThenDate,
  type EventTimeFilter,
  type SearchEventHit,
} from '../utils'
import { ConfirmModal } from './ConfirmModal'
import { EventCountdown } from './EventCountdown'
import { EventModal } from './EventModal'
import { NameModal } from './NameModal'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
  searchQuery: string
  onClearSearch: () => void
}

type NameModalKind =
  | { type: 'category' }
  | { type: 'subcategory'; categoryId: string }
  | { type: 'rename-category'; categoryId: string; name: string }
  | { type: 'rename-sub'; categoryId: string; subId: string; name: string }
  | null

type ConfirmState = {
  title: string
  message: string
  detail?: string
  onConfirm: () => void
}

function eventStatusClass(eventAt: string): string {
  const status = getEventTimeStatus(eventAt)
  if (status === 'upcoming') return 'event-upcoming'
  if (status === 'past') return 'event-past'
  return ''
}

export function EventsTab({ data, onChange, searchQuery, onClearSearch }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null)
  const [eventModal, setEventModal] = useState<Event | null | 'new'>(null)
  const [nameModal, setNameModal] = useState<NameModalKind>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [statusFilter, setStatusFilter] = useState<EventTimeFilter>('all')

  const selectedCategory = data.categories.find((c) => c.id === selectedCategoryId)
  const selectedSub = selectedCategory?.subcategories.find((s) => s.id === selectedSubId)

  const isSearchMode = searchQuery.length > 0
  const isAllEventsView = !selectedCategoryId && !selectedSubId && !isSearchMode
  const isCategoryView = Boolean(selectedCategoryId && !selectedSubId && !isSearchMode)

  const searchScope = useMemo(() => {
    if (selectedCategoryId && selectedSubId) {
      return { categoryId: selectedCategoryId, subcategoryId: selectedSubId }
    }
    if (selectedCategoryId) {
      return { categoryId: selectedCategoryId }
    }
    return undefined
  }, [selectedCategoryId, selectedSubId])

  const searchHits = useMemo(
    () => (searchQuery ? searchEvents(data, searchQuery, searchScope) : []),
    [data, searchQuery, searchScope]
  )

  const sourceHits = useMemo((): SearchEventHit[] => {
    if (isSearchMode) return searchHits
    if (selectedSub && selectedCategoryId) {
      return sortEventHitsByPinThenDate(
        selectedSub.events.map((event) => ({
          event,
          categoryId: selectedCategoryId,
          subcategoryId: selectedSub.id,
          categoryName: selectedCategory?.name ?? '',
          subcategoryName: selectedSub.name,
        }))
      )
    }
    if (selectedCategoryId && isCategoryView && selectedCategory) {
      const hits: SearchEventHit[] = []
      for (const sub of selectedCategory.subcategories) {
        for (const event of sub.events) {
          hits.push({
            event,
            categoryId: selectedCategoryId,
            subcategoryId: sub.id,
            categoryName: selectedCategory.name,
            subcategoryName: sub.name,
          })
        }
      }
      return sortEventHitsByPinThenDate(hits)
    }
    return collectAllEvents(data)
  }, [
    data,
    isSearchMode,
    isCategoryView,
    searchHits,
    selectedSub,
    selectedCategoryId,
    selectedCategory,
  ])

  const displayHits = useMemo(
    () => filterEventsByStatus(sourceHits, statusFilter),
    [sourceHits, statusFilter]
  )

  const clearSelection = () => {
    setSelectedCategoryId(null)
    setSelectedSubId(null)
  }

  const update = useCallback(
    (fn: (d: AppData) => AppData) => onChange(fn(data)),
    [data, onChange]
  )

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectSub = (categoryId: string, subId: string) => {
    setSelectedCategoryId(categoryId)
    setSelectedSubId(subId)
    setExpanded((prev) => new Set(prev).add(categoryId))
  }

  const renderStatusFilter = () => (
    <div className="events-filter" role="group" aria-label="Фильтр по статусу">
      <span className="events-filter-label">Фильтр:</span>
      {(
        [
          { value: 'all' as const, label: 'Все' },
          { value: 'upcoming' as const, label: 'Активные' },
          { value: 'past' as const, label: 'Прошедшие' },
          { value: 'pinned' as const, label: '📌 Закреплённые' },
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

  const renderEventsPanel = (
    title: string,
    breadcrumb: string,
    headerAction?: React.ReactNode
  ) => (
    <>
      <div className="main-header">
        <div>
          <h1>{title}</h1>
          <div className="breadcrumb">{breadcrumb}</div>
        </div>
        {headerAction}
      </div>
      <div className="events-toolbar">
        {renderStatusFilter()}
        <p className="events-legend">
          <span className="legend-dot legend-upcoming" />
          активные
          <span className="legend-dot legend-past" />
          прошедшие
        </p>
      </div>
      <div className="events-list">
        {displayHits.length === 0 ? (
          <div className="empty-state" style={{ flex: 1 }}>
            {sourceHits.length === 0
              ? isSearchMode
                ? 'Ничего не найдено. Попробуйте другое слово.'
                : 'Нет событий. Выберите подкатегорию слева и нажмите «+ Событие».'
              : 'Нет событий с выбранным фильтром.'}
          </div>
        ) : (
          displayHits.map((hit) =>
            renderEventCard(hit.event, {
              categoryId: hit.categoryId,
              subId: hit.subcategoryId,
              breadcrumb:
                isAllEventsView ||
                isCategoryView ||
                (isSearchMode && !selectedSubId)
                  ? `${hit.categoryName} → ${hit.subcategoryName}`
                  : undefined,
            })
          )
        )}
      </div>
    </>
  )

  const addCategory = (name: string) => {
    const cat: Category = {
      id: uuid(),
      name,
      subcategories: [],
    }
    update((d) => ({ ...d, categories: [...d.categories, cat] }))
    setExpanded((prev) => new Set(prev).add(cat.id))
    setSelectedCategoryId(cat.id)
    setSelectedSubId(null)
  }

  const addSubcategory = (categoryId: string, name: string) => {
    const sub: Subcategory = { id: uuid(), name, events: [] }
    update((d) => ({
      ...d,
      categories: d.categories.map((c) =>
        c.id === categoryId
          ? { ...c, subcategories: [...c.subcategories, sub] }
          : c
      ),
    }))
    setExpanded((prev) => new Set(prev).add(categoryId))
    selectSub(categoryId, sub.id)
  }

  const renameCategory = (categoryId: string, name: string) => {
    update((d) => ({
      ...d,
      categories: d.categories.map((c) =>
        c.id === categoryId ? { ...c, name } : c
      ),
    }))
  }

  const renameSub = (categoryId: string, subId: string, name: string) => {
    update((d) => ({
      ...d,
      categories: d.categories.map((c) =>
        c.id === categoryId
          ? {
              ...c,
              subcategories: c.subcategories.map((s) =>
                s.id === subId ? { ...s, name } : s
              ),
            }
          : c
      ),
    }))
  }

  const requestDeleteCategory = (categoryId: string, name: string) => {
    setConfirm({
      title: 'Удалить категорию?',
      message: 'Будут удалены все подкатегории и события внутри. Это действие нельзя отменить.',
      detail: name,
      onConfirm: () => {
        update((d) => ({
          ...d,
          categories: d.categories.filter((c) => c.id !== categoryId),
        }))
        if (selectedCategoryId === categoryId) {
          setSelectedCategoryId(null)
          setSelectedSubId(null)
        }
      },
    })
  }

  const requestDeleteSub = (
    categoryId: string,
    subId: string,
    categoryName: string,
    subName: string
  ) => {
    setConfirm({
      title: 'Удалить подкатегорию?',
      message: 'Все события в этой подкатегории будут удалены без возможности восстановления.',
      detail: `${categoryName} → ${subName}`,
      onConfirm: () => {
        update((d) => ({
          ...d,
          categories: d.categories.map((c) =>
            c.id === categoryId
              ? { ...c, subcategories: c.subcategories.filter((s) => s.id !== subId) }
              : c
          ),
        }))
        if (selectedSubId === subId) setSelectedSubId(null)
      },
    })
  }

  const saveEvent = (fields: {
    title: string
    description: string
    eventAt: string
    remindAt: string
  }) => {
    if (!selectedCategoryId || !selectedSubId) return

    update((d) => ({
      ...d,
      categories: d.categories.map((c) => {
        if (c.id !== selectedCategoryId) return c
        return {
          ...c,
          subcategories: c.subcategories.map((s) => {
            if (s.id !== selectedSubId) return s
            if (eventModal && eventModal !== 'new') {
              return {
                ...s,
                events: s.events.map((e) =>
                  e.id === eventModal.id
                    ? {
                        ...e,
                        ...fields,
                        reminded: false,
                      }
                    : e
                ),
              }
            }
            const ev: Event = {
              id: uuid(),
              ...fields,
              pinned: false,
              reminded: false,
              createdAt: new Date().toISOString(),
            }
            return { ...s, events: [...s.events, ev] }
          }),
        }
      }),
    }))
    setEventModal(null)
  }

  const requestDeleteEvent = (
    categoryId: string,
    subId: string,
    eventId: string,
    title: string
  ) => {
    setConfirm({
      title: 'Удалить событие?',
      message: 'Событие будет удалено из списка.',
      detail: title,
      onConfirm: () => {
        update((d) => ({
          ...d,
          categories: d.categories.map((c) =>
            c.id === categoryId
              ? {
                  ...c,
                  subcategories: c.subcategories.map((s) =>
                    s.id === subId
                      ? { ...s, events: s.events.filter((e) => e.id !== eventId) }
                      : s
                  ),
                }
              : c
          ),
        }))
      },
    })
  }

  const togglePin = (categoryId: string, subId: string, eventId: string) => {
    update((d) => ({
      ...d,
      categories: d.categories.map((c) =>
        c.id === categoryId
          ? {
              ...c,
              subcategories: c.subcategories.map((s) =>
                s.id === subId
                  ? {
                      ...s,
                      events: s.events.map((e) =>
                        e.id === eventId ? { ...e, pinned: !e.pinned } : e
                      ),
                    }
                  : s
              ),
            }
          : c
      ),
    }))
  }

  const openEventForEdit = (
    categoryId: string,
    subId: string,
    event: Event
  ) => {
    setSelectedCategoryId(categoryId)
    setSelectedSubId(subId)
    setExpanded((prev) => new Set(prev).add(categoryId))
    setEventModal(event)
  }

  const collapsedCountdowns = useMemo(
    () => new Set(data.settings?.collapsedEventCountdowns ?? []),
    [data.settings?.collapsedEventCountdowns]
  )

  const toggleEventCountdown = (eventId: string) => {
    update((d) => {
      const list = d.settings?.collapsedEventCountdowns ?? []
      const next = list.includes(eventId)
        ? list.filter((id) => id !== eventId)
        : [...list, eventId]
      return {
        ...d,
        settings: {
          ...d.settings!,
          collapsedEventCountdowns: next,
        },
      }
    })
  }

  const renderEventCard = (
    ev: Event,
    ctx: { categoryId: string; subId: string; breadcrumb?: string }
  ) => {
    const status = getEventTimeStatus(ev.eventAt)
    const statusLabel =
      status === 'upcoming' ? 'Активно' : status === 'past' ? 'Прошло' : null

    const deleteIn = daysUntilAutoDelete(ev.eventAt)

    return (
      <article
        key={ev.id}
        className={`event-card ${ev.pinned ? 'pinned' : ''} ${eventStatusClass(ev.eventAt)}`}
      >
        <div className="event-body">
          {ctx.breadcrumb && (
            <p className="event-breadcrumb">{ctx.breadcrumb}</p>
          )}
          <div className="event-title">
            {ev.title}
            {statusLabel && (
              <span className={`event-status-badge status-${status}`}>
                {statusLabel}
              </span>
            )}
            {ev.pinned && <span className="pin-badge">📌 Закреплено</span>}
          </div>
          {ev.description && <p className="event-desc">{ev.description}</p>}
          {status === 'upcoming' && (
            <EventCountdown
              eventAt={ev.eventAt}
              showCollapse
              expanded={!collapsedCountdowns.has(ev.id)}
              onToggleCollapse={() => toggleEventCountdown(ev.id)}
            />
          )}
          {status === 'past' && deleteIn !== null && (
            <p className="event-delete-hint">Удалится через {formatDeleteInDays(deleteIn)}</p>
          )}
          <div className="event-meta">
            <span>Событие: {formatDateTime(ev.eventAt)}</span>
            {ev.remindAt ? (
              <span>Напоминание: {formatDateTime(ev.remindAt)}</span>
            ) : (
              <span className="event-meta-muted">Без напоминания</span>
            )}
          </div>
        </div>
        <div className="event-actions">
          <button
            className="btn-icon"
            title={ev.pinned ? 'Открепить' : 'Закрепить'}
            onClick={() => togglePin(ctx.categoryId, ctx.subId, ev.id)}
          >
            {ev.pinned ? '📌' : '📍'}
          </button>
          <button
            className="btn-icon"
            title="Редактировать"
            onClick={() => openEventForEdit(ctx.categoryId, ctx.subId, ev)}
          >
            ✎
          </button>
          <button
            className="btn-icon btn-danger"
            title="Удалить"
            onClick={() =>
              requestDeleteEvent(ctx.categoryId, ctx.subId, ev.id, ev.title)
            }
          >
            ×
          </button>
        </div>
      </article>
    )
  }

  return (
    <div className="events-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Категории</h2>
          <div className="sidebar-actions">
            <button
              className="btn btn-primary"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => setNameModal({ type: 'category' })}
              title="Новая категория"
            >
              +
            </button>
          </div>
        </div>
        <div className="tree">
          <div
            className={`category-row all-events-row ${isAllEventsView ? 'selected' : ''}`}
            onClick={clearSelection}
          >
            <span className="chevron" style={{ visibility: 'hidden' }}>
              ▶
            </span>
            <span className="label-grow">Все события</span>
          </div>
          {data.categories.length === 0 && (
            <p style={{ padding: 12, fontSize: 15, color: 'var(--text-muted)' }}>
              Создайте категорию, например «Игра»
            </p>
          )}
          {data.categories.map((cat) => (
            <div key={cat.id} className="category-block">
              <div
                className={`category-row ${selectedCategoryId === cat.id && !selectedSubId ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedCategoryId(cat.id)
                  setSelectedSubId(null)
                }}
              >
                <button
                  type="button"
                  className="chevron chevron-btn"
                  aria-label={expanded.has(cat.id) ? 'Свернуть' : 'Развернуть'}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleExpand(cat.id)
                  }}
                >
                  {expanded.has(cat.id) ? '▼' : '▶'}
                </button>
                <span className="label-grow">{cat.name}</span>
                <button
                  className="btn-icon"
                  title="Подкатегория"
                  onClick={(e) => {
                    e.stopPropagation()
                    setNameModal({ type: 'subcategory', categoryId: cat.id })
                  }}
                >
                  +
                </button>
                <button
                  className="btn-icon"
                  title="Переименовать"
                  onClick={(e) => {
                    e.stopPropagation()
                    setNameModal({
                      type: 'rename-category',
                      categoryId: cat.id,
                      name: cat.name,
                    })
                  }}
                >
                  ✎
                </button>
                <button
                  className="btn-icon btn-danger"
                  title="Удалить"
                  onClick={(e) => {
                    e.stopPropagation()
                    requestDeleteCategory(cat.id, cat.name)
                  }}
                >
                  ×
                </button>
              </div>
              {expanded.has(cat.id) && (
                <div className="sub-list">
                  {cat.subcategories.map((sub) => (
                    <div
                      key={sub.id}
                      className={`sub-row ${selectedSubId === sub.id ? 'selected' : ''}`}
                      onClick={() => selectSub(cat.id, sub.id)}
                    >
                      <span className="label-grow">{sub.name}</span>
                      <button
                        className="btn-icon"
                        title="Переименовать"
                        onClick={(e) => {
                          e.stopPropagation()
                          setNameModal({
                            type: 'rename-sub',
                            categoryId: cat.id,
                            subId: sub.id,
                            name: sub.name,
                          })
                        }}
                      >
                        ✎
                      </button>
                      <button
                        className="btn-icon btn-danger"
                        title="Удалить"
                        onClick={(e) => {
                          e.stopPropagation()
                          requestDeleteSub(cat.id, sub.id, cat.name, sub.name)
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {cat.subcategories.length === 0 && (
                    <p style={{ padding: '6px 10px', fontSize: 14, color: 'var(--text-muted)' }}>
                      Добавьте подкатегорию
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </aside>

      <section className="main-panel">
        {isSearchMode
          ? renderEventsPanel(
              'Результаты поиска',
              selectedSub && selectedCategory
                ? `${selectedCategory.name} → ${selectedSub.name} · «${searchQuery}» — показано ${displayHits.length} из ${sourceHits.length}`
                : selectedCategory
                  ? `${selectedCategory.name} · «${searchQuery}» — показано ${displayHits.length} из ${sourceHits.length}`
                  : `Запрос: «${searchQuery}» — показано ${displayHits.length} из ${sourceHits.length}`,
              <button type="button" className="btn" onClick={onClearSearch}>
                Сбросить
              </button>
            )
          : isAllEventsView
            ? renderEventsPanel(
                'Все события',
                `Всего: ${displayHits.length}${statusFilter !== 'all' ? ` (фильтр: ${statusFilter === 'upcoming' ? 'активные' : statusFilter === 'past' ? 'прошедшие' : statusFilter === 'pinned' ? 'закреплённые' : ''})` : ''}`
              )
            : isCategoryView && selectedCategory
              ? renderEventsPanel(
                  selectedCategory.name,
                  `События категории · ${displayHits.length}${statusFilter !== 'all' ? ` · фильтр: ${statusFilter === 'upcoming' ? 'активные' : statusFilter === 'past' ? 'прошедшие' : 'закреплённые'}` : ''}`
                )
              : renderEventsPanel(
                selectedSub!.name,
                `${selectedCategory?.name} → ${selectedSub!.name}`,
                <button
                  className="btn btn-primary"
                  onClick={() => setEventModal('new')}
                >
                  + Событие
                </button>
              )}
      </section>

      <EventModal
        open={eventModal !== null}
        initial={eventModal && eventModal !== 'new' ? eventModal : null}
        onClose={() => setEventModal(null)}
        onSave={saveEvent}
      />

      <ConfirmModal
        open={confirm !== null}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        detail={confirm?.detail}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm?.onConfirm()}
      />

      <NameModal
        open={nameModal !== null}
        title={
          nameModal?.type === 'category'
            ? 'Новая категория'
            : nameModal?.type === 'subcategory'
              ? 'Новая подкатегория'
              : 'Переименовать'
        }
        placeholder={
          nameModal?.type === 'subcategory' ? 'Лига легенд' : 'Игра'
        }
        initial={
          nameModal?.type === 'rename-category' || nameModal?.type === 'rename-sub'
            ? nameModal.name
            : ''
        }
        onClose={() => setNameModal(null)}
        onSave={(name) => {
          if (!nameModal) return
          if (nameModal.type === 'category') addCategory(name)
          else if (nameModal.type === 'subcategory')
            addSubcategory(nameModal.categoryId, name)
          else if (nameModal.type === 'rename-category')
            renameCategory(nameModal.categoryId, name)
          else if (nameModal.type === 'rename-sub')
            renameSub(nameModal.categoryId, nameModal.subId, name)
          setNameModal(null)
        }}
      />
    </div>
  )
}
