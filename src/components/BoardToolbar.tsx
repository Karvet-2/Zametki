import type { BoardTextAlign, BoardToolPrefs, BoardVerticalAlign } from '../types'
import { BOARD_BORDER_COLORS, BOARD_TEXT_COLORS } from '../boardHelpers'
import { BoardAlignStack } from './BoardAlignStack'
import { BoardColorPicker } from './BoardColorPicker'
import { BoardFontSizePicker } from './BoardFontSizePicker'

interface Props {
  prefs: BoardToolPrefs
  hasTextSelection: boolean
  onCreateTable: () => void
  onTextColor: (color: string) => void
  onBorderColor: (color: string) => void
  onAddTextColorToPalette: (color: string) => void
  onAddBorderColorToPalette: (color: string) => void
  onFontSize: (size: number) => void
  onTextAlign: (align: BoardTextAlign) => void
  onTextVAlign: (align: BoardVerticalAlign) => void
}

export function BoardToolbar({
  prefs,
  hasTextSelection,
  onCreateTable,
  onTextColor,
  onBorderColor,
  onAddTextColorToPalette,
  onAddBorderColorToPalette,
  onFontSize,
  onTextAlign,
  onTextVAlign,
}: Props) {
  const textColor = prefs.lastTextColor ?? BOARD_TEXT_COLORS[0]
  const borderColor = prefs.lastBorderColor ?? BOARD_BORDER_COLORS[0]
  const fontSize = prefs.lastFontSize ?? 14
  const disabled = !hasTextSelection

  return (
    <div className="board-tools-panel">
      <div className="board-tools-group">
        <span className="board-tools-label">Вставка</span>
        <button type="button" className="btn btn-sm" onClick={onCreateTable} title="Создать таблицу">
          ⊞ Таблица
        </button>
      </div>
      <div className="board-tools-divider" />
      <div className={`board-tools-group board-tools-text${disabled ? ' board-tools-text--idle' : ''}`}>
        <span className="board-tools-label">Заметка</span>
        <BoardFontSizePicker value={fontSize} disabled={disabled} onChange={onFontSize} />
        <BoardAlignStack
          hAlign={prefs.lastTextAlign ?? 'left'}
          vAlign={prefs.lastTextVAlign ?? 'top'}
          disabled={disabled}
          onHAlign={onTextAlign}
          onVAlign={onTextVAlign}
        />
        <BoardColorPicker
          label="Цвет"
          currentColor={textColor}
          presets={BOARD_TEXT_COLORS}
          customColors={prefs.customTextColors}
          disabled={disabled}
          onPick={onTextColor}
          onAddToPalette={onAddTextColorToPalette}
        />
        <BoardColorPicker
          label="Ободок"
          currentColor={borderColor}
          presets={BOARD_BORDER_COLORS}
          customColors={prefs.customBorderColors}
          disabled={disabled}
          onPick={onBorderColor}
          onAddToPalette={onAddBorderColorToPalette}
        />
      </div>
    </div>
  )
}
