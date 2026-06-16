import type { BoardVerticalAlign } from '../types'

const VALIGNS: { value: BoardVerticalAlign; label: string; icon: string }[] = [
  { value: 'top', label: 'По верху', icon: '⤒' },
  { value: 'middle', label: 'По центру', icon: '⤡' },
  { value: 'bottom', label: 'По низу', icon: '⤓' },
]

interface Props {
  value?: BoardVerticalAlign
  disabled?: boolean
  compact?: boolean
  onChange: (align: BoardVerticalAlign) => void
}

export function BoardVerticalAlignButtons({ value = 'top', disabled, compact, onChange }: Props) {
  return (
    <div className={`board-align-group${compact ? ' board-align-group--compact' : ''}`}>
      {!compact && <span className="board-tools-label">По высоте</span>}
      {VALIGNS.map((a) => (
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
