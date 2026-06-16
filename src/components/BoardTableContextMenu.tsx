import { useEffect, useRef } from 'react'

interface Props {
  x: number
  y: number
  col: number
  row: number
  cols: number
  rows: number
  onClose: () => void
  onInsertColLeft: () => void
  onInsertColRight: () => void
  onDeleteCol: () => void
  onInsertRowAbove: () => void
  onInsertRowBelow: () => void
  onDeleteRow: () => void
}

export function BoardTableContextMenu({
  x,
  y,
  col,
  row,
  cols,
  rows,
  onClose,
  onInsertColLeft,
  onInsertColRight,
  onDeleteCol,
  onInsertRowAbove,
  onInsertRowBelow,
  onDeleteRow,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const colN = col + 1
  const rowN = row + 1

  return (
    <div
      ref={ref}
      className="board-table-menu"
      style={{ position: 'fixed', left: x, top: y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <p className="board-table-menu-title">
        Ячейка {rowN}×{colN}
      </p>
      <div className="board-table-menu-section">
        <span className="board-table-menu-label">Столбцы</span>
        <button type="button" className="board-table-menu-item" onClick={onInsertColLeft}>
          ← Столбец слева
        </button>
        <button type="button" className="board-table-menu-item" onClick={onInsertColRight}>
          Столбец справа →
        </button>
        <button
          type="button"
          className="board-table-menu-item board-table-menu-item--danger"
          disabled={cols <= 1}
          onClick={onDeleteCol}
        >
          Удалить столбец {colN}
        </button>
      </div>
      <div className="board-table-menu-section">
        <span className="board-table-menu-label">Строки</span>
        <button type="button" className="board-table-menu-item" onClick={onInsertRowAbove}>
          ↑ Строка выше
        </button>
        <button type="button" className="board-table-menu-item" onClick={onInsertRowBelow}>
          Строка ниже ↓
        </button>
        <button
          type="button"
          className="board-table-menu-item board-table-menu-item--danger"
          disabled={rows <= 1}
          onClick={onDeleteRow}
        >
          Удалить строку {rowN}
        </button>
      </div>
    </div>
  )
}
