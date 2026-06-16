import type { BoardTextAlign } from '../types'

const ALIGNS: { value: BoardTextAlign; label: string; icon: string }[] = [
  { value: 'left', label: 'По левому краю', icon: '⫷' },
  { value: 'center', label: 'По центру', icon: '≡' },
  { value: 'right', label: 'По правому краю', icon: '⫸' },
]

interface Props {
  value?: BoardTextAlign
  disabled?: boolean
  compact?: boolean
  onChange: (align: BoardTextAlign) => void
}

export function BoardAlignButtons({ value = 'left', disabled, compact, onChange }: Props) {
  return (
    <div className={`board-align-group${compact ? ' board-align-group--compact' : ''}`}>
      {!compact && <span className="board-tools-label">Выравнивание</span>}
      {ALIGNS.map((a) => (
        <button
          key={a.value}
          type="button"
          className={`btn btn-sm board-align-btn${value === a.value ? ' board-align-btn--active' : ''}`}
          disabled={disabled}
          title={a.label}
          onClick={() => onChange(a.value)}
        >
          {a.icon}
        </button>
      ))}
    </div>
  )
}
