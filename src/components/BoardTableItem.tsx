import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { BoardItem, BoardTableData, BoardTableSelection, BoardTextAlign, BoardToolPrefs, BoardVerticalAlign } from '../types'
import {
  BOARD_TEXT_COLORS,
  TABLE_COL_HEADER_H,
  TABLE_ROW_HEADER_W,
  BOARD_ITEM_HANDLE_H,
  BOARD_TABLE_CELL_TEXT_DEFAULT,
  cellStyleFromTable,
  colLabel,
  deleteTableCol,
  deleteTableRow,
  insertTableCol,
  insertTableRow,
  resizeTableCol,
  resizeTableRow,
  scaleTableData,
  setTableCellAlign,
  setTableCellFontSize,
  setTableCellTextColor,
  setTableCellVAlign,
  tableItemSize,
  vAlignToFlex,
} from '../boardHelpers'
import { BoardAlignStack } from './BoardAlignStack'
import { BoardColorPicker } from './BoardColorPicker'
import { BoardFontSizePicker } from './BoardFontSizePicker'
import { BoardTableContextMenu } from './BoardTableContextMenu'

interface Props {
  item: BoardItem
  selected: boolean
  viewportScale: number
  toolPrefs: BoardToolPrefs
  onPatch: (patch: Partial<BoardItem>) => void
  onPatchTable: (tableData: BoardTableData) => void
  onToolPrefsPatch: (patch: Partial<BoardToolPrefs>) => void
  onFocus: () => void
}

type MenuState = { x: number; y: number; row: number; col: number }

export function BoardTableItem({
  item,
  selected,
  viewportScale,
  toolPrefs,
  onPatch,
  onPatchTable,
  onToolPrefsPatch,
  onFocus,
}: Props) {
  const td = item.tableData!
  const colResizeRef = useRef<{ col: number; startX: number; startW: number } | null>(null)
  const rowResizeRef = useRef<{ row: number; startY: number; startH: number } | null>(null)
  const pendingColRef = useRef<{ col: number; width: number } | null>(null)
  const pendingRowRef = useRef<{ row: number; height: number } | null>(null)
  const tdRef = useRef(td)
  tdRef.current = td

  const [liveCol, setLiveCol] = useState<{ col: number; width: number } | null>(null)
  const [liveRow, setLiveRow] = useState<{ row: number; height: number } | null>(null)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [selection, setSelection] = useState<BoardTableSelection>({ kind: 'cell', row: 0, col: 0 })

  const colWidths = td.colWidths.map((w, i) => (liveCol?.col === i ? liveCol.width : w))
  const rowHeights = td.rowHeights.map((h, i) => (liveRow?.row === i ? liveRow.height : h))

  const defaultFont = item.fontSize ?? toolPrefs.lastFontSize ?? 14
  const defaultColor = BOARD_TABLE_CELL_TEXT_DEFAULT
  const applyColorFallback = toolPrefs.lastTextColor ?? BOARD_TEXT_COLORS[0]

  useEffect(() => {
    const size = tableItemSize(td)
    if (item.width !== size.width || item.height !== size.height) {
      onPatch({ width: size.width, height: size.height })
    }
  }, [item.id, item.width, item.height, td, onPatch])

  const syncSize = (next: BoardTableData) => {
    const size = tableItemSize(next)
    onPatch({ tableData: next, width: size.width, height: size.height })
  }

  const isCellSelected = (ri: number, ci: number) => {
    if (selection.kind === 'all') return true
    if (selection.kind === 'row') return selection.index === ri
    if (selection.kind === 'col') return selection.index === ci
    return selection.row === ri && selection.col === ci
  }

  const commitCell = (row: number, col: number, value: string) => {
    const cells = td.cells.map((r) => [...r])
    if (cells[row]?.[col] === value) return
    cells[row][col] = value
    onPatchTable({ ...td, cells })
  }

  const currentHAlign = (): BoardTextAlign => {
    if (selection.kind === 'cell') {
      return cellStyleFromTable(td, selection.row, selection.col, { fontSize: defaultFont, textColor: defaultColor }).hAlign
    }
    const r = selection.kind === 'row' ? selection.index : 0
    const c = selection.kind === 'col' ? selection.index : 0
    return cellStyleFromTable(td, r, c, { fontSize: defaultFont, textColor: defaultColor }).hAlign
  }

  const currentVAlign = (): BoardVerticalAlign => {
    if (selection.kind === 'cell') {
      return cellStyleFromTable(td, selection.row, selection.col, { fontSize: defaultFont, textColor: defaultColor }).vAlign
    }
    const r = selection.kind === 'row' ? selection.index : 0
    const c = selection.kind === 'col' ? selection.index : 0
    return cellStyleFromTable(td, r, c, { fontSize: defaultFont, textColor: defaultColor }).vAlign
  }

  const currentFontSize = (): number => {
    if (selection.kind === 'cell') {
      return cellStyleFromTable(td, selection.row, selection.col, { fontSize: defaultFont, textColor: defaultColor }).fontSize
    }
    const r = selection.kind === 'row' ? selection.index : 0
    const c = selection.kind === 'col' ? selection.index : 0
    return cellStyleFromTable(td, r, c, { fontSize: defaultFont, textColor: defaultColor }).fontSize
  }

  const currentTextColor = (): string => {
    if (selection.kind === 'cell') {
      return cellStyleFromTable(td, selection.row, selection.col, { fontSize: defaultFont, textColor: defaultColor }).color
    }
    const r = selection.kind === 'row' ? selection.index : 0
    const c = selection.kind === 'col' ? selection.index : 0
    return cellStyleFromTable(td, r, c, { fontSize: defaultFont, textColor: defaultColor }).color
  }

  useEffect(() => {
    const scale = viewportScale || 1
    const onMove = (e: PointerEvent) => {
      const colR = colResizeRef.current
      if (colR) {
        const dw = (e.clientX - colR.startX) / scale
        pendingColRef.current = { col: colR.col, width: Math.max(40, Math.round(colR.startW + dw)) }
        setLiveCol({ col: colR.col, width: pendingColRef.current.width })
        return
      }
      const rowR = rowResizeRef.current
      if (rowR) {
        const dh = (e.clientY - rowR.startY) / scale
        pendingRowRef.current = { row: rowR.row, height: Math.max(24, Math.round(rowR.startH + dh)) }
        setLiveRow({ row: rowR.row, height: pendingRowRef.current.height })
      }
    }
    const onUp = () => {
      if (colResizeRef.current && pendingColRef.current) {
        const next = resizeTableCol(tdRef.current, pendingColRef.current.col, pendingColRef.current.width)
        const size = tableItemSize(next)
        onPatch({ tableData: next, width: size.width, height: size.height })
      } else if (rowResizeRef.current && pendingRowRef.current) {
        const next = resizeTableRow(tdRef.current, pendingRowRef.current.row, pendingRowRef.current.height)
        const size = tableItemSize(next)
        onPatch({ tableData: next, width: size.width, height: size.height })
      }
      colResizeRef.current = null
      rowResizeRef.current = null
      pendingColRef.current = null
      pendingRowRef.current = null
      setLiveCol(null)
      setLiveRow(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [onPatch, viewportScale])

  const openMenu = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault()
    e.stopPropagation()
    setSelection({ kind: 'cell', row, col })
    setMenu({ x: e.clientX, y: e.clientY, row, col })
  }

  const gridCols = `${TABLE_ROW_HEADER_W}px ${colWidths.map((w) => `${w}px`).join(' ')}`
  const gridRows = `${TABLE_COL_HEADER_H}px ${rowHeights.map((h) => `${h}px`).join(' ')}`

  return (
    <div className="board-table" onFocus={onFocus}>
      <div
        className={`board-table-inner-bar${selected ? '' : ' board-table-inner-bar--idle'}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <BoardFontSizePicker
          value={currentFontSize()}
          disabled={!selected}
          onChange={(size) => {
            if (!selected) return
            onToolPrefsPatch({ lastFontSize: size })
            syncSize(setTableCellFontSize(td, selection, size, defaultFont))
          }}
        />
        <BoardColorPicker
          label="Цвет"
          currentColor={currentTextColor()}
          presets={BOARD_TEXT_COLORS}
          customColors={toolPrefs.customTextColors}
          disabled={!selected}
          onPick={(c) => {
            if (!selected) return
            onToolPrefsPatch({ lastTextColor: c })
            syncSize(setTableCellTextColor(td, selection, c, applyColorFallback))
          }}
          onAddToPalette={(c) =>
            onToolPrefsPatch({ customTextColors: [...new Set([c, ...toolPrefs.customTextColors])].slice(0, 10) })
          }
        />
        <BoardAlignStack
          hAlign={currentHAlign()}
          vAlign={currentVAlign()}
          disabled={!selected}
          onHAlign={(a) => selected && syncSize(setTableCellAlign(td, selection, a))}
          onVAlign={(a) => selected && syncSize(setTableCellVAlign(td, selection, a))}
        />
      </div>
      <div
        className="board-table-frame"
        style={{ gridTemplateColumns: gridCols, gridTemplateRows: gridRows }}
      >
        <button
          type="button"
          className={`board-table-corner${selection.kind === 'all' ? ' board-table-header--active' : ''}`}
          style={{ gridColumn: 1, gridRow: 1 }}
          title="Выбрать всю таблицу"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            setSelection({ kind: 'all' })
            onFocus()
          }}
        />
        {td.colWidths.map((_, ci) => (
          <button
            key={`h-${ci}`}
            type="button"
            className={`board-table-col-head${selection.kind === 'col' && selection.index === ci ? ' board-table-header--active' : ''}`}
            style={{ gridColumn: ci + 2, gridRow: 1 }}
            title={`Столбец ${colLabel(ci)}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setSelection({ kind: 'col', index: ci })
              onFocus()
            }}
          >
            {colLabel(ci)}
          </button>
        ))}
        {td.rowHeights.map((_, ri) => (
          <button
            key={`r-${ri}`}
            type="button"
            className={`board-table-row-head${selection.kind === 'row' && selection.index === ri ? ' board-table-header--active' : ''}`}
            style={{ gridColumn: 1, gridRow: ri + 2 }}
            title={`Строка ${ri + 1}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setSelection({ kind: 'row', index: ri })
              onFocus()
            }}
          >
            {ri + 1}
          </button>
        ))}
        {td.cells.map((row, ri) =>
          row.map((cell, ci) => {
            const st = cellStyleFromTable(td, ri, ci, { fontSize: defaultFont, textColor: defaultColor })
            const active = isCellSelected(ri, ci)
            return (
              <div
                key={`${ri}-${ci}`}
                className={`board-table-cell-wrap${active ? ' board-table-cell-wrap--sel' : ''}${selection.kind === 'cell' && selection.row === ri && selection.col === ci ? ' board-table-cell-wrap--focus' : ''}`}
                style={{
                  gridColumn: ci + 2,
                  gridRow: ri + 2,
                  alignItems: vAlignToFlex(st.vAlign),
                }}
                onContextMenu={(e) => openMenu(e, ri, ci)}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  if (e.button === 0) {
                    setSelection({ kind: 'cell', row: ri, col: ci })
                    onFocus()
                  }
                }}
              >
                <input
                  className="board-table-cell"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  value={cell}
                  style={{ fontSize: st.fontSize, color: st.color, textAlign: st.hAlign }}
                  onFocus={() => {
                    setSelection({ kind: 'cell', row: ri, col: ci })
                    onFocus()
                  }}
                  onChange={(e) => commitCell(ri, ci, e.target.value)}
                />
                {selected && ci < td.cols - 1 && (
                  <span
                    className="board-table-col-resize"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      e.preventDefault()
                      colResizeRef.current = { col: ci, startX: e.clientX, startW: colWidths[ci] }
                    }}
                  />
                )}
                {selected && ri < td.rows - 1 && (
                  <span
                    className="board-table-row-resize"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      e.preventDefault()
                      rowResizeRef.current = { row: ri, startY: e.clientY, startH: rowHeights[ri] }
                    }}
                  />
                )}
              </div>
            )
          })
        )}
      </div>
      {menu &&
        createPortal(
          <BoardTableContextMenu
            x={menu.x}
            y={menu.y}
            row={menu.row}
            col={menu.col}
            cols={td.cols}
            rows={td.rows}
            onClose={() => setMenu(null)}
            onInsertColLeft={() => {
              syncSize(insertTableCol(td, menu.col))
              setMenu(null)
            }}
            onInsertColRight={() => {
              syncSize(insertTableCol(td, menu.col + 1))
              setMenu(null)
            }}
            onDeleteCol={() => {
              syncSize(deleteTableCol(td, menu.col))
              setMenu(null)
            }}
            onInsertRowAbove={() => {
              syncSize(insertTableRow(td, menu.row))
              setMenu(null)
            }}
            onInsertRowBelow={() => {
              syncSize(insertTableRow(td, menu.row + 1))
              setMenu(null)
            }}
            onDeleteRow={() => {
              syncSize(deleteTableRow(td, menu.row))
              setMenu(null)
            }}
          />,
          document.body
        )}
    </div>
  )
}

export function scaleTableItem(item: BoardItem, newW: number, newH: number): Partial<BoardItem> {
  if (!item.tableData) return { width: newW, height: newH }
  const tableData = scaleTableData(item.tableData, newW, newH - BOARD_ITEM_HANDLE_H)
  const size = tableItemSize(tableData)
  return { tableData, width: size.width, height: size.height }
}
