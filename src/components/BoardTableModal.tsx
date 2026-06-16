interface Props {
  open: boolean
  onClose: () => void
  onCreate: (cols: number, rows: number) => void
}

export function BoardTableModal({ open, onClose, onCreate }: Props) {
  if (!open) return null

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const cols = Math.min(20, Math.max(1, Number(fd.get('cols')) || 3))
    const rows = Math.min(50, Math.max(1, Number(fd.get('rows')) || 3))
    onCreate(cols, rows)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal board-table-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Новая таблица</h3>
        <form onSubmit={handleSubmit}>
          <div className="board-table-modal-grid">
            <div className="form-group">
              <label htmlFor="board-cols">Столбцов</label>
              <input id="board-cols" name="cols" type="number" min={1} max={20} defaultValue={3} required />
            </div>
            <div className="form-group">
              <label htmlFor="board-rows">Строк</label>
              <input id="board-rows" name="rows" type="number" min={1} max={50} defaultValue={3} required />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Создать
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
