import { useCallback, useEffect, useRef, useState } from 'react'

import type { ActiveTab, AppData } from './types'

import { api } from './api'

import { emptyData, normalizeData, pushSearchHistory, purgeExpiredEvents } from './utils'

import { useReminders } from './hooks/useReminders'

import { ElectronBanner } from './components/ElectronBanner'

import { BoardTab } from './components/BoardTab'

import { EventsTab } from './components/EventsTab'

import { InAppReminderToast } from './components/InAppReminderToast'

import { SettingsTab } from './components/SettingsTab'

import { TasksTab } from './components/TasksTab'

import { hasElectronApi } from './lib/electron'



export default function App() {

  const [tab, setTab] = useState<ActiveTab>('events')

  const [data, setData] = useState<AppData>(emptyData())

  const [loaded, setLoaded] = useState(false)

  const [searchDraft, setSearchDraft] = useState('')

  const [searchQuery, setSearchQuery] = useState('')

  const [searchFocused, setSearchFocused] = useState(false)

  const lastHistoryQuery = useRef('')

  const searchWrapRef = useRef<HTMLDivElement>(null)

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const skipNextSaveRef = useRef(false)

  const isSavingRef = useRef(false)



  useEffect(() => {

    api.loadData().then((d) => {

      setData(normalizeData(d))

      setLoaded(true)

    })

  }, [])



  useEffect(() => {

    if (!loaded || !hasElectronApi()) return

    const unsub = window.api.onDataChanged?.(() => {

      if (isSavingRef.current) return

      if (saveTimerRef.current) {

        clearTimeout(saveTimerRef.current)

        saveTimerRef.current = null

      }

      skipNextSaveRef.current = true

      api.loadData().then((d) => setData(normalizeData(d)))

    })

    return () => unsub?.()

  }, [loaded])



  useEffect(() => {

    if (!loaded) return

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)

    saveTimerRef.current = setTimeout(() => {

      saveTimerRef.current = null

      if (skipNextSaveRef.current) {

        skipNextSaveRef.current = false

        return

      }

      void (async () => {

        isSavingRef.current = true

        try {

          await api.saveData(data)

        } finally {

          isSavingRef.current = false

        }

      })()

    }, 300)

    return () => {

      if (saveTimerRef.current) {

        clearTimeout(saveTimerRef.current)

        saveTimerRef.current = null

      }

    }

  }, [data, loaded])



  useEffect(() => {

    if (tab !== 'events') return

    const t = window.setTimeout(() => {

      const q = searchDraft.trim()

      setSearchQuery(q)

    }, 200)

    return () => clearTimeout(t)

  }, [searchDraft, tab])



  useEffect(() => {

    if (tab !== 'events') return

    const q = searchQuery.trim()

    if (!q || q === lastHistoryQuery.current) return

    lastHistoryQuery.current = q

    setData((prev) => ({

      ...prev,

      settings: {

        ...prev.settings!,

        searchHistory: pushSearchHistory(prev.settings?.searchHistory ?? [], q),

      },

    }))

  }, [searchQuery, tab])



  useEffect(() => {

    const onDoc = (e: MouseEvent) => {

      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {

        setSearchFocused(false)

      }

    }

    document.addEventListener('mousedown', onDoc)

    return () => document.removeEventListener('mousedown', onDoc)

  }, [])



  const markReminded = useCallback((eventIds: string[]) => {

    setData((prev) => ({

      ...prev,

      categories: prev.categories.map((c) => ({

        ...c,

        subcategories: c.subcategories.map((s) => ({

          ...s,

          events: s.events.map((e) =>

            eventIds.includes(e.id) ? { ...e, reminded: true } : e

          ),

        })),

      })),

    }))

  }, [])



  useReminders(data, markReminded)



  useEffect(() => {

    if (!loaded) return

    const id = window.setInterval(() => {

      setData((prev) => {

        const next = purgeExpiredEvents(prev.categories)

        if (JSON.stringify(next) === JSON.stringify(prev.categories)) return prev

        return { ...prev, categories: next }

      })

    }, 300_000)

    return () => clearInterval(id)

  }, [loaded])



  if (!loaded) {

    return (

      <div className="empty-state" style={{ height: '100vh' }}>

        Загрузка...

      </div>

    )

  }



  const useInAppReminders = loaded && !hasElectronApi()

  const searchHistory = data.settings?.searchHistory ?? []



  return (

    <div className="app">

      <ElectronBanner />

      {useInAppReminders && data.settings && (

        <InAppReminderToast settings={data.settings} />

      )}

      <nav className="tabs">

        <div className="tabs-nav">

          <button

            className={`tab ${tab === 'events' ? 'active' : ''}`}

            onClick={() => setTab('events')}

          >

            События

          </button>

          <button

            className={`tab ${tab === 'board' ? 'active' : ''}`}

            onClick={() => setTab('board')}

          >

            Доска

          </button>

          <button

            className={`tab ${tab === 'tasks' ? 'active' : ''}`}

            onClick={() => setTab('tasks')}

          >

            Задачи

          </button>

          <button

            className={`tab ${tab === 'settings' ? 'active' : ''}`}

            onClick={() => setTab('settings')}

          >

            Настройки

          </button>

        </div>

        <div className="tabs-search-wrap" ref={searchWrapRef}>

          <input

            type="search"

            className="tabs-search-input"

            placeholder="Поиск событий..."

            value={searchDraft}

            onChange={(e) => setSearchDraft(e.target.value)}

            onFocus={() => setSearchFocused(true)}

            disabled={tab !== 'events'}

          />

          {tab === 'events' && searchFocused && searchHistory.length > 0 && !searchDraft && (

            <ul className="tabs-search-history">

              {searchHistory.map((item) => (

                <li key={item}>

                  <button type="button" onClick={() => setSearchDraft(item)}>

                    {item}

                  </button>

                </li>

              ))}

            </ul>

          )}

        </div>

      </nav>

      {tab === 'events' && (

        <EventsTab

          data={data}

          onChange={setData}

          searchQuery={searchQuery}

          onClearSearch={() => {

            setSearchQuery('')

            setSearchDraft('')

            lastHistoryQuery.current = ''

          }}

        />

      )}

      {tab === 'board' && <BoardTab data={data} onChange={setData} />}

      {tab === 'tasks' && <TasksTab data={data} onChange={setData} />}

      {tab === 'settings' && (

        <SettingsTab data={data} onChange={setData} />

      )}

    </div>

  )

}


