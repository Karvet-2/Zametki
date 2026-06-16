import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import './quest-modal.css'
import { QuestModal } from './components/QuestModal'

import { buildPreviewQuestPayload } from './utils'

function QuestModalDemo() {
  const [open, setOpen] = useState(true)
  const preview = buildPreviewQuestPayload()

  return (
    <div className="quest-demo-page">
      <div className="quest-demo-bg" aria-hidden />
      <main className="quest-demo-main">
        <h1 className="quest-demo-title">Quest Modal — прототип</h1>
        <p className="quest-demo-desc">
          Тестовая страница. Окно открывается сразу — Esc или «Закрыть».
        </p>
        <button type="button" className="quest-demo-open" onClick={() => setOpen(true)}>
          Открыть окно квеста
        </button>
      </main>

      <QuestModal
        open={open}
        onClose={() => setOpen(false)}
        headerTitle={preview.headerTitle}
        subtitle={preview.subtitle}
        goalLabel={preview.goalLabel}
        tasks={preview.tasks}
      />
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QuestModalDemo />
  </React.StrictMode>
)
