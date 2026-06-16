import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BOARD_FONT_SIZES } from '../boardHelpers'

interface Props {
  value: number
  disabled?: boolean
  onChange: (size: number) => void
}

export function BoardFontSizePicker({ value, disabled, onChange }: Props) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [custom, setCustom] = useState(String(value))

  useEffect(() => {
    setCustom(String(value))
  }, [value])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return
      setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open])

  const toggle = () => {
    if (disabled) return
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect()
      setPos({ x: r.left, y: r.bottom + 6 })
    }
    setOpen((v) => !v)
  }

  const apply = (size: number) => {
    const clamped = Math.min(72, Math.max(8, Math.round(size * 2) / 2))
    onChange(clamped)
    setCustom(String(clamped))
  }

  const applyCustom = () => {
    const n = parseFloat(custom.replace(',', '.'))
    if (Number.isFinite(n)) apply(n)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="board-size-btn"
        disabled={disabled}
        title="Размер текста"
        onClick={toggle}
      >
        <span className="board-size-btn-value">{value}</span>
        <span className="board-size-btn-label">Кегль</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="board-size-popover"
            style={{ left: pos.x, top: pos.y }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <p className="board-color-popover-title">Размер (px)</p>
            <div className="board-size-presets">
              {BOARD_FONT_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`btn btn-sm board-font-btn${value === sz ? ' board-font-btn--active' : ''}`}
                  onClick={() => {
                    apply(sz)
                    setOpen(false)
                  }}
                >
                  {sz}
                </button>
              ))}
            </div>
            <div className="board-size-custom">
              <input
                type="text"
                inputMode="decimal"
                value={custom}
                placeholder="11 или 11.5"
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyCustom()
                }}
              />
              <button type="button" className="btn btn-sm" onClick={applyCustom}>
                OK
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
