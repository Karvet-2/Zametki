import type {
  BoardTableData,
  BoardTableSelection,
  BoardTextAlign,
  BoardVerticalAlign,
} from './types'
import type { BoardToolPrefs } from './types'

export const BOARD_ACCENT_COLOR = '#f0b429'
export const BOARD_TABLE_CELL_TEXT_DEFAULT = '#e8eaef'

export const BOARD_TEXT_COLORS = [
  BOARD_ACCENT_COLOR,
  '#e8eaef',
  '#f87171',
  '#fbbf24',
  '#34d399',
  '#60a5fa',
  '#a78bfa',
  '#f472b6',
] as const

export const BOARD_BORDER_COLORS = [
  BOARD_ACCENT_COLOR,
  'rgba(255,255,255,0.15)',
  '#f87171',
  '#fbbf24',
  '#34d399',
  '#60a5fa',
  '#a78bfa',
  '#f472b6',
] as const

export const BOARD_FONT_SIZES = [10, 11, 12, 14, 16, 18, 20, 24] as const

export const MAX_CUSTOM_COLORS = 10

export const BOARD_ITEM_HANDLE_H = 34
export const TABLE_INNER_BAR_H = 54
export const TABLE_ROW_HEADER_W = 32
export const TABLE_COL_HEADER_H = 24

/** @deprecated */
export const TABLE_HANDLE_H = TABLE_INNER_BAR_H

export function defaultBoardToolPrefs(): BoardToolPrefs {
  return {
    customTextColors: [],
    customBorderColors: [],
    lastFontSize: 14,
    lastTextVAlign: 'top',
    lastTextAlign: 'left',
    lastTextColor: BOARD_ACCENT_COLOR,
    lastBorderColor: BOARD_ACCENT_COLOR,
  }
}

export function addCustomColor(list: string[], color: string, max = MAX_CUSTOM_COLORS): string[] {
  const next = list.filter((c) => c !== color)
  return [color, ...next].slice(0, max)
}

export function colLabel(index: number): string {
  let n = index + 1
  let s = ''
  while (n > 0) {
    n -= 1
    s = String.fromCharCode(65 + (n % 26)) + s
    n = Math.floor(n / 26)
  }
  return s
}

export function selectionToScope(sel: BoardTableSelection): 'all' | 'row' | 'col' | 'cell' {
  if (sel.kind === 'all') return 'all'
  if (sel.kind === 'row') return 'row'
  if (sel.kind === 'col') return 'col'
  return 'cell'
}

export function selectionRowCol(sel: BoardTableSelection): { row: number; col: number } {
  if (sel.kind === 'row') return { row: sel.index, col: 0 }
  if (sel.kind === 'col') return { row: 0, col: sel.index }
  if (sel.kind === 'cell') return { row: sel.row, col: sel.col }
  return { row: 0, col: 0 }
}

function fillGrid<T>(rows: number, cols: number, fill: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill))
}

export function ensureCellAlign(td: BoardTableData): BoardTextAlign[][] {
  const grid = fillGrid<BoardTextAlign>(td.rows, td.cols, 'left')
  for (let r = 0; r < td.rows; r++) {
    for (let c = 0; c < td.cols; c++) {
      const v = td.cellAlign?.[r]?.[c]
      grid[r][c] = v === 'center' || v === 'right' ? v : 'left'
    }
  }
  return grid
}

export function ensureCellVAlign(td: BoardTableData): BoardVerticalAlign[][] {
  const grid = fillGrid<BoardVerticalAlign>(td.rows, td.cols, 'top')
  for (let r = 0; r < td.rows; r++) {
    for (let c = 0; c < td.cols; c++) {
      const v = td.cellVAlign?.[r]?.[c]
      grid[r][c] = v === 'middle' || v === 'bottom' ? v : 'top'
    }
  }
  return grid
}

export function ensureCellFontSize(td: BoardTableData, fallback: number): number[][] {
  const grid = fillGrid<number>(td.rows, td.cols, fallback)
  for (let r = 0; r < td.rows; r++) {
    for (let c = 0; c < td.cols; c++) {
      const v = td.cellFontSize?.[r]?.[c]
      if (typeof v === 'number' && v >= 8) grid[r][c] = v
    }
  }
  return grid
}

export function ensureCellTextColor(td: BoardTableData, fallback: string): string[][] {
  const grid = fillGrid<string>(td.rows, td.cols, fallback)
  for (let r = 0; r < td.rows; r++) {
    for (let c = 0; c < td.cols; c++) {
      const v = td.cellTextColor?.[r]?.[c]
      if (typeof v === 'string' && v) grid[r][c] = v
    }
  }
  return grid
}

function forEachInScope(
  td: BoardTableData,
  sel: BoardTableSelection,
  fn: (row: number, col: number) => void
) {
  if (sel.kind === 'all') {
    for (let r = 0; r < td.rows; r++) for (let c = 0; c < td.cols; c++) fn(r, c)
  } else if (sel.kind === 'row') {
    for (let c = 0; c < td.cols; c++) fn(sel.index, c)
  } else if (sel.kind === 'col') {
    for (let r = 0; r < td.rows; r++) fn(r, sel.index)
  } else {
    fn(sel.row, sel.col)
  }
}

export function setTableCellAlign(
  td: BoardTableData,
  sel: BoardTableSelection,
  align: BoardTextAlign
): BoardTableData {
  const cellAlign = ensureCellAlign(td)
  forEachInScope(td, sel, (r, c) => {
    cellAlign[r][c] = align
  })
  return { ...td, cellAlign }
}

export function setTableCellVAlign(
  td: BoardTableData,
  sel: BoardTableSelection,
  align: BoardVerticalAlign
): BoardTableData {
  const cellVAlign = ensureCellVAlign(td)
  forEachInScope(td, sel, (r, c) => {
    cellVAlign[r][c] = align
  })
  return { ...td, cellVAlign }
}

export function setTableCellFontSize(
  td: BoardTableData,
  sel: BoardTableSelection,
  size: number,
  fallback: number
): BoardTableData {
  const cellFontSize = ensureCellFontSize(td, fallback)
  forEachInScope(td, sel, (r, c) => {
    cellFontSize[r][c] = size
  })
  return { ...td, cellFontSize }
}

export function setTableCellTextColor(
  td: BoardTableData,
  sel: BoardTableSelection,
  color: string,
  fallback: string
): BoardTableData {
  const cellTextColor = ensureCellTextColor(td, fallback)
  forEachInScope(td, sel, (r, c) => {
    cellTextColor[r][c] = color
  })
  return { ...td, cellTextColor }
}

function spliceGridCol<T>(grid: T[][], at: number, fill: T): T[][] {
  return grid.map((row) => {
    const next = [...row]
    next.splice(at, 0, fill)
    return next
  })
}

function filterGridRow<T>(grid: T[][], at: number): T[][] {
  return grid.filter((_, i) => i !== at)
}

function filterGridCol<T>(grid: T[][], at: number): T[][] {
  return grid.map((row) => row.filter((_, i) => i !== at))
}

export function createTableData(cols: number, rows: number): BoardTableData {
  const c = Math.min(20, Math.max(1, cols))
  const r = Math.min(50, Math.max(1, rows))
  return {
    cols: c,
    rows: r,
    colWidths: Array.from({ length: c }, () => 100),
    rowHeights: Array.from({ length: r }, () => 36),
    cells: Array.from({ length: r }, () => Array.from({ length: c }, () => '')),
    cellAlign: fillGrid<BoardTextAlign>(r, c, 'left'),
    cellVAlign: fillGrid<BoardVerticalAlign>(r, c, 'top'),
  }
}

/** Размер тела таблицы (без ручки перетаскивания). */
export function tableDimensions(td: BoardTableData) {
  return {
    width: TABLE_ROW_HEADER_W + td.colWidths.reduce((a, b) => a + b, 0) + 2,
    height:
      TABLE_INNER_BAR_H +
      TABLE_COL_HEADER_H +
      td.rowHeights.reduce((a, b) => a + b, 0) +
      2,
  }
}

export function tableItemSize(td: BoardTableData) {
  const dim = tableDimensions(td)
  return { width: dim.width, height: dim.height + BOARD_ITEM_HANDLE_H }
}

export function insertTableRow(td: BoardTableData, at: number): BoardTableData {
  const idx = Math.max(0, Math.min(at, td.rows))
  const rowHeights = [...td.rowHeights]
  rowHeights.splice(idx, 0, 36)
  const cells = td.cells.map((row) => [...row])
  cells.splice(idx, 0, Array.from({ length: td.cols }, () => ''))
  const cellAlign = ensureCellAlign(td)
  cellAlign.splice(idx, 0, Array.from({ length: td.cols }, () => 'left' as BoardTextAlign))
  const cellVAlign = ensureCellVAlign(td)
  cellVAlign.splice(idx, 0, Array.from({ length: td.cols }, () => 'top' as BoardVerticalAlign))
  let cellFontSize = td.cellFontSize ? td.cellFontSize.map((r) => [...r]) : undefined
  if (cellFontSize) cellFontSize.splice(idx, 0, Array.from({ length: td.cols }, () => 0))
  let cellTextColor = td.cellTextColor ? td.cellTextColor.map((r) => [...r]) : undefined
  if (cellTextColor) cellTextColor.splice(idx, 0, Array.from({ length: td.cols }, () => ''))
  return { ...td, rows: td.rows + 1, rowHeights, cells, cellAlign, cellVAlign, cellFontSize, cellTextColor }
}

export function deleteTableRow(td: BoardTableData, at: number): BoardTableData {
  if (td.rows <= 1) return td
  const idx = Math.max(0, Math.min(at, td.rows - 1))
  return {
    ...td,
    rows: td.rows - 1,
    rowHeights: td.rowHeights.filter((_, i) => i !== idx),
    cells: td.cells.filter((_, i) => i !== idx),
    cellAlign: filterGridRow(ensureCellAlign(td), idx),
    cellVAlign: filterGridRow(ensureCellVAlign(td), idx),
    cellFontSize: td.cellFontSize ? filterGridRow(td.cellFontSize, idx) : undefined,
    cellTextColor: td.cellTextColor ? filterGridRow(td.cellTextColor, idx) : undefined,
  }
}

export function insertTableCol(td: BoardTableData, at: number): BoardTableData {
  const idx = Math.max(0, Math.min(at, td.cols))
  const colWidths = [...td.colWidths]
  colWidths.splice(idx, 0, 100)
  const cells = td.cells.map((row) => {
    const next = [...row]
    next.splice(idx, 0, '')
    return next
  })
  return {
    ...td,
    cols: td.cols + 1,
    colWidths,
    cells,
    cellAlign: spliceGridCol(ensureCellAlign(td), idx, 'left'),
    cellVAlign: spliceGridCol(ensureCellVAlign(td), idx, 'top'),
    cellFontSize: td.cellFontSize ? spliceGridCol(td.cellFontSize, idx, 0) : undefined,
    cellTextColor: td.cellTextColor ? spliceGridCol(td.cellTextColor, idx, '') : undefined,
  }
}

export function deleteTableCol(td: BoardTableData, at: number): BoardTableData {
  if (td.cols <= 1) return td
  const idx = Math.max(0, Math.min(at, td.cols - 1))
  return {
    ...td,
    cols: td.cols - 1,
    colWidths: td.colWidths.filter((_, i) => i !== idx),
    cells: td.cells.map((row) => row.filter((_, i) => i !== idx)),
    cellAlign: filterGridCol(ensureCellAlign(td), idx),
    cellVAlign: filterGridCol(ensureCellVAlign(td), idx),
    cellFontSize: td.cellFontSize ? filterGridCol(td.cellFontSize, idx) : undefined,
    cellTextColor: td.cellTextColor ? filterGridCol(td.cellTextColor, idx) : undefined,
  }
}

export function resizeTableCol(td: BoardTableData, col: number, width: number): BoardTableData {
  const colWidths = [...td.colWidths]
  colWidths[col] = Math.max(40, Math.round(width))
  return { ...td, colWidths }
}

export function resizeTableRow(td: BoardTableData, row: number, height: number): BoardTableData {
  const rowHeights = [...td.rowHeights]
  rowHeights[row] = Math.max(24, Math.round(height))
  return { ...td, rowHeights }
}

export function scaleTableData(td: BoardTableData, newW: number, newH: number): BoardTableData {
  const cur = tableDimensions(td)
  const innerW = cur.width - 2
  const innerH = cur.height - TABLE_INNER_BAR_H - 2
  const sx = innerW > 0 ? (newW - 2) / innerW : 1
  const sy = innerH > 0 ? (newH - TABLE_INNER_BAR_H - 2) / innerH : 1
  return {
    ...td,
    colWidths: td.colWidths.map((w) => Math.max(40, Math.round(w * sx))),
    rowHeights: td.rowHeights.map((h) => Math.max(24, Math.round(h * sy))),
  }
}

export function rectsIntersect(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

export function cellStyleFromTable(
  td: BoardTableData,
  row: number,
  col: number,
  defaults: { fontSize: number; textColor: string }
) {
  const hAlign = ensureCellAlign(td)[row]?.[col] ?? 'left'
  const vAlign = ensureCellVAlign(td)[row]?.[col] ?? 'top'
  const fontSize = td.cellFontSize?.[row]?.[col] || defaults.fontSize
  const color = td.cellTextColor?.[row]?.[col] || defaults.textColor
  return { hAlign, vAlign, fontSize, color }
}

export function vAlignToFlex(v: BoardVerticalAlign): string {
  if (v === 'middle') return 'center'
  if (v === 'bottom') return 'flex-end'
  return 'flex-start'
}
