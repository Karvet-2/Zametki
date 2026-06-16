import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { v4 as uuid } from 'uuid'
import type { AppData, BoardCategory, BoardSubcategory, BoardTextAlign, BoardVerticalAlign } from '../types'
import { addCustomColor, defaultBoardToolPrefs } from '../boardHelpers'
import { BoardCanvas, type BoardCanvasHandle, type BoardItemsUpdater } from './BoardCanvas'
import { BoardTableModal } from './BoardTableModal'
import { BoardToolbar } from './BoardToolbar'
import { ConfirmModal } from './ConfirmModal'
import { NameModal } from './NameModal'

interface Props {
  data: AppData
  onChange: Dispatch<SetStateAction<AppData>>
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

export function BoardTab({ data, onChange }: Props) {
  const categories = data.boardCategories ?? []
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null)
  const [nameModal, setNameModal] = useState<NameModalKind>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [tableModalOpen, setTableModalOpen] = useState(false)
  const [hasTextSelection, setHasTextSelection] = useState(false)
  const canvasRef = useRef<BoardCanvasHandle>(null)

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId)
  const selectedSub = selectedCategory?.subcategories.find((s) => s.id === selectedSubId)
  const boardPrefs = data.boardToolPrefs ?? defaultBoardToolPrefs()

  const update = useCallback(
    (fn: (d: AppData) => AppData) => onChange((prev) => fn(prev)),
    [onChange]
  )

  const setBoardCategories = (fn: (cats: BoardCategory[]) => BoardCategory[]) => {
    update((d) => ({ ...d, boardCategories: fn(d.boardCategories ?? []) }))
  }

  const updateSubItems = (categoryId: string, subId: string, updater: BoardItemsUpdater) => {
    setBoardCategories((cats) =>
      cats.map((cat) =>
        cat.id !== categoryId
          ? cat
          : {
              ...cat,
              subcategories: cat.subcategories.map((sub) =>
                sub.id !== subId ? sub : { ...sub, items: updater(sub.items) }
              ),
            }
      )
    )
  }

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

  const addCategory = (name: string) => {
    const cat: BoardCategory = {
      id: uuid(),
      name,
      subcategories: [],
    }
    setBoardCategories((cats) => [...cats, cat])
    setExpanded((prev) => new Set(prev).add(cat.id))
    setSelectedCategoryId(cat.id)
    setSelectedSubId(null)
  }

  const addSubcategory = (categoryId: string, name: string) => {
    const sub: BoardSubcategory = {
      id: uuid(),
      name,
      items: [],
    }
    setBoardCategories((cats) =>
      cats.map((cat) =>
        cat.id === categoryId
          ? { ...cat, subcategories: [...cat.subcategories, sub] }
          : cat
      )
    )
    selectSub(categoryId, sub.id)
  }

  const renameCategory = (categoryId: string, name: string) => {
    setBoardCategories((cats) =>
      cats.map((cat) => (cat.id === categoryId ? { ...cat, name } : cat))
    )
  }

  const renameSub = (categoryId: string, subId: string, name: string) => {
    setBoardCategories((cats) =>
      cats.map((cat) =>
        cat.id !== categoryId
          ? cat
          : {
              ...cat,
              subcategories: cat.subcategories.map((sub) =>
                sub.id === subId ? { ...sub, name } : sub
              ),
            }
      )
    )
  }

  const deleteCategory = (categoryId: string) => {
    setBoardCategories((cats) => cats.filter((c) => c.id !== categoryId))
    if (selectedCategoryId === categoryId) {
      setSelectedCategoryId(null)
      setSelectedSubId(null)
    }
  }

  const deleteSub = (categoryId: string, subId: string) => {
    setBoardCategories((cats) =>
      cats.map((cat) =>
        cat.id !== categoryId
          ? cat
          : { ...cat, subcategories: cat.subcategories.filter((s) => s.id !== subId) }
      )
    )
    if (selectedSubId === subId) setSelectedSubId(null)
  }

  const countItemsInCategory = (cat: BoardCategory) =>
    cat.subcategories.reduce((n, sub) => n + sub.items.length, 0)

  const patchBoardPrefs = (patch: Partial<typeof boardPrefs>) => {
    update((d) => ({
      ...d,
      boardToolPrefs: { ...defaultBoardToolPrefs(), ...d.boardToolPrefs, ...patch },
    }))
  }

  const handleTextColor = (color: string) => {
    canvasRef.current?.setTextColor(color)
    patchBoardPrefs({ lastTextColor: color })
  }

  const handleBorderColor = (color: string) => {
    canvasRef.current?.setBorderColor(color)
    patchBoardPrefs({ lastBorderColor: color })
  }

  const handleFontSize = (size: number) => {
    canvasRef.current?.setFontSize(size)
    patchBoardPrefs({ lastFontSize: size })
  }

  const handleTextAlign = (align: BoardTextAlign) => {
    canvasRef.current?.setTextAlign(align)
    patchBoardPrefs({ lastTextAlign: align })
  }

  const handleTextVAlign = (align: BoardVerticalAlign) => {
    canvasRef.current?.setTextVAlign(align)
    patchBoardPrefs({ lastTextVAlign: align })
  }

  return (
    <div className="events-layout board-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Доски</h2>
          <div className="sidebar-actions">
            <button
              type="button"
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
          {categories.length === 0 && (
            <p style={{ padding: 12, fontSize: 15, color: 'var(--text-muted)' }}>
              Создайте категорию, например «Идеи» или «Проекты»
            </p>
          )}
          {categories.map((cat) => (
            <div key={cat.id} className="category-block">
              <div
                className={`category-row ${selectedCategoryId === cat.id && !selectedSubId ? 'selected' : ''}`}
                onClick={() => {
                  toggleExpand(cat.id)
                  setSelectedCategoryId(cat.id)
                  setSelectedSubId(null)
                }}
              >
                <span className="chevron">{expanded.has(cat.id) ? '▼' : '▶'}</span>
                <span className="label-grow">{cat.name}</span>
                <button
                  type="button"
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
                  type="button"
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
                  type="button"
                  className="btn-icon btn-danger"
                  title="Удалить"
                  onClick={(e) => {
                    e.stopPropagation()
                    const n = countItemsInCategory(cat)
                    setConfirm({
                      title: 'Удалить категорию?',
                      message: 'Все доски и заметки внутри будут удалены.',
                      detail: cat.name + (n ? ` (${n} элементов)` : ''),
                      onConfirm: () => deleteCategory(cat.id),
                    })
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
                        type="button"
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
                        type="button"
                        className="btn-icon btn-danger"
                        title="Удалить"
                        onClick={(e) => {
                          e.stopPropagation()
                          setConfirm({
                            title: 'Удалить доску?',
                            message: 'Все заметки и картинки на этой доске будут удалены.',
                            detail: sub.name + (sub.items.length ? ` (${sub.items.length} элементов)` : ''),
                            onConfirm: () => deleteSub(cat.id, sub.id),
                          })
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {cat.subcategories.length === 0 && (
                    <p style={{ padding: '6px 10px', fontSize: 14, color: 'var(--text-muted)' }}>
                      Добавьте подкатегорию — это отдельная доска
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </aside>

      <section className="main-panel board-main">
        {selectedSub && selectedCategoryId ? (
          <>
            <header className="main-header">
              <div>
                <h1>{selectedSub.name}</h1>
                <p className="breadcrumb">
                  {selectedCategory?.name} → {selectedSub.name}
                </p>
              </div>
            </header>
            <BoardToolbar
              prefs={boardPrefs}
              hasTextSelection={hasTextSelection}
              onCreateTable={() => setTableModalOpen(true)}
              onTextColor={handleTextColor}
              onBorderColor={handleBorderColor}
              onAddTextColorToPalette={(c) =>
                patchBoardPrefs({ customTextColors: addCustomColor(boardPrefs.customTextColors, c) })
              }
              onAddBorderColorToPalette={(c) =>
                patchBoardPrefs({ customBorderColors: addCustomColor(boardPrefs.customBorderColors, c) })
              }
              onFontSize={handleFontSize}
              onTextAlign={handleTextAlign}
              onTextVAlign={handleTextVAlign}
            />
            <BoardCanvas
              ref={canvasRef}
              items={selectedSub.items}
              toolPrefs={boardPrefs}
              onToolPrefsPatch={patchBoardPrefs}
              onChange={(updater) => updateSubItems(selectedCategoryId, selectedSub.id, updater)}
              onSelectionChange={(info) => setHasTextSelection(info.hasText)}
            />
            <BoardTableModal
              open={tableModalOpen}
              onClose={() => setTableModalOpen(false)}
              onCreate={(cols, rows) => canvasRef.current?.addTable(cols, rows)}
            />
          </>
        ) : selectedCategory && !selectedSubId ? (
          <div className="empty-state board-empty">
            <p>
              <strong>{selectedCategory.name}</strong>
            </p>
            <p>Выберите доску слева или создайте подкатегорию (+).</p>
          </div>
        ) : (
          <div className="empty-state board-empty">
            <p>Выберите категорию и доску слева</p>
            <p className="board-empty-sub">
              На доске можно кликать, писать, перетаскивать заметки и вставлять картинки (Ctrl+V).
            </p>
          </div>
        )}
      </section>

      <NameModal
        open={nameModal !== null}
        title={
          nameModal?.type === 'category'
            ? 'Новая категория'
            : nameModal?.type === 'subcategory'
              ? 'Новая доска'
              : nameModal?.type === 'rename-category'
                ? 'Переименовать категорию'
                : 'Переименовать доску'
        }
        placeholder={
          nameModal?.type === 'subcategory' ? 'Название доски' : 'Название'
        }
        initial={
          nameModal?.type === 'rename-category' || nameModal?.type === 'rename-sub'
            ? nameModal.name
            : ''
        }
        onClose={() => setNameModal(null)}
        onSave={(name: string) => {
          if (!nameModal) return
          if (nameModal.type === 'category') addCategory(name)
          else if (nameModal.type === 'subcategory') addSubcategory(nameModal.categoryId, name)
          else if (nameModal.type === 'rename-category') renameCategory(nameModal.categoryId, name)
          else if (nameModal.type === 'rename-sub')
            renameSub(nameModal.categoryId, nameModal.subId, name)
          setNameModal(null)
        }}
      />

      <ConfirmModal
        open={confirm !== null}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        detail={confirm?.detail}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.onConfirm()
          setConfirm(null)
        }}
      />
    </div>
  )
}
