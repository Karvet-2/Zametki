import React, { useCallback, useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import './quest-modal.css'
import { QuestModal } from './components/QuestModal'
import {
  buildQuestTasksFromEvent,
  normalizeData,
  removeEventFromData,
} from './utils'
import type { QuestModalPayload } from './types'

const CLOSE_ANIM_MS = 580
const COMPLETE_ANIM_MS = 1850

function parsePayload(): QuestModalPayload {
  const p = new URLSearchParams(window.location.search)
  let tasks = []
  try {
    const raw = p.get('tasks')
    if (raw) tasks = JSON.parse(decodeURIComponent(raw))
  } catch {
    tasks = []
  }
  return {
    eventId: p.get('eventId') ?? '',
    title: p.get('title') ?? '',
    description: p.get('description') ?? '',
    categoryName: p.get('categoryName') ?? '',
    subcategoryName: p.get('subcategoryName') ?? '',
    eventAt: p.get('eventAt') ?? '',
    headerTitle: p.get('headerTitle') ?? 'QUEST INFO',
    subtitle: p.get('subtitle') ?? '',
    goalLabel: p.get('goalLabel') ?? 'ДЕТАЛИ',
    tasks,
  }
}

function QuestWindowApp() {
  const [payload, setPayload] = useState(parsePayload)
  const [completing, setCompleting] = useState(false)
  const [dismissing, setDismissing] = useState(false)
  const closingRef = useRef(false)

  useEffect(() => {
    document.body.classList.add('quest-window-body')
    return () => document.body.classList.remove('quest-window-body')
  }, [])

  useEffect(() => {
    const unsub = window.api?.onQuestUpdate?.((p) => {
      const next = p as QuestModalPayload
      setPayload((prev) => ({
        ...prev,
        ...next,
        tasks: next.tasks ?? prev.tasks,
      }))
    })
    return () => unsub?.()
  }, [])

  const dismiss = useCallback(() => {
    if (payload.eventId && payload.eventId !== 'preview') {
      window.api?.dismissQuest?.(payload.eventId)
    }
    window.close()
  }, [payload.eventId])

  const persistEventRemoval = useCallback(async () => {
    if (!payload.eventId || payload.eventId === 'preview') return
    const raw = await window.api.loadData()
    const data = normalizeData(raw)
    let next = data
    for (const cat of data.categories) {
      for (const sub of cat.subcategories) {
        if (sub.events.some((e) => e.id === payload.eventId)) {
          next = normalizeData(
            removeEventFromData(data, cat.id, sub.id, payload.eventId)
          )
          break
        }
      }
    }
    await window.api.saveData(next)
  }, [payload.eventId])

  const dismissWithAnimation = useCallback(async () => {
    if (closingRef.current) return
    closingRef.current = true
    setDismissing(true)
    await new Promise((r) => setTimeout(r, CLOSE_ANIM_MS))
    dismiss()
  }, [dismiss])

  const completeWithAnimation = useCallback(async () => {
    if (closingRef.current) return
    closingRef.current = true
    setCompleting(true)
    await new Promise((r) => setTimeout(r, COMPLETE_ANIM_MS))
    await persistEventRemoval()
    dismiss()
  }, [dismiss, persistEventRemoval])

  useEffect(() => {
    const unsubDismiss = window.api.onQuestDismissVoice?.(() => {
      void dismissWithAnimation()
    })
    const unsubComplete = window.api.onQuestCompleteVoice?.(() => {
      void completeWithAnimation()
    })
    return () => {
      unsubDismiss?.()
      unsubComplete?.()
    }
  }, [dismissWithAnimation, completeWithAnimation])

  const tasks =
    (payload.tasks?.length ?? 0) > 0
      ? payload.tasks!
      : buildQuestTasksFromEvent({
          id: payload.eventId,
          title: payload.title,
          description: payload.description,
          eventAt: payload.eventAt,
          remindAt: '',
          pinned: false,
          reminded: false,
          createdAt: '',
        })

  return (
    <QuestModal
      key={payload.eventId}
      open
      completing={completing}
      dismissing={dismissing}
      mode="windowed"
      headerTitle={payload.headerTitle}
      subtitle={payload.subtitle}
      goalLabel={payload.goalLabel}
      tasks={tasks}
      onClose={() => void dismissWithAnimation()}
      onFinish={() => void completeWithAnimation()}
    />
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QuestWindowApp />
  </React.StrictMode>
)
