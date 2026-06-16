import type { BoardTextAlign, BoardVerticalAlign } from '../types'
import { BoardAlignButtons } from './BoardAlignButtons'
import { BoardVerticalAlignButtons } from './BoardVerticalAlignButtons'

interface Props {
  hAlign?: BoardTextAlign
  vAlign?: BoardVerticalAlign
  disabled?: boolean
  onHAlign: (align: BoardTextAlign) => void
  onVAlign: (align: BoardVerticalAlign) => void
}

export function BoardAlignStack({ hAlign = 'left', vAlign = 'top', disabled, onHAlign, onVAlign }: Props) {
  return (
    <div className={`board-align-stack${disabled ? ' board-align-stack--disabled' : ''}`}>
      <BoardAlignButtons compact value={hAlign} disabled={disabled} onChange={onHAlign} />
      <BoardVerticalAlignButtons compact value={vAlign} disabled={disabled} onChange={onVAlign} />
    </div>
  )
}
