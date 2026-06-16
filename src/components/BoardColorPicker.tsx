import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  label: string
  currentColor: string
  presets: readonly string[]
  customColors: string[]
  disabled?: boolean
  onPick: (color: string) => void
  onAddToPalette: (color: string) => void
}

function swatchStyle(color: string): React.CSSProperties {
  return {
    background: color,
    borderColor: color === 'rgba(255,255,255,0.15)' ? 'var(--border)' : color,
  }
}

function toHex(color: string) {
  if (color.startsWith('#') && color.length >= 7) return color.slice(0, 7)
  return '#ffffff'
}

export function BoardColorPicker({
  label,
  currentColor,
  presets,
  customColors,
  disabled,
  onPick,
  onAddToPalette,
}: Props) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const lockCloseRef = useRef(false)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [rgb, setRgb] = useState(toHex(currentColor))
  const [hex, setHex] = useState(toHex(currentColor))

  useEffect(() => {
    const h = toHex(currentColor)
    setRgb(h)
    setHex(h)
  }, [currentColor])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (lockCloseRef.current) return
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

  const applyColor = (c: string, close = false) => {
    onPick(c)
    if (c.startsWith('#')) {
      setRgb(c)
      setHex(c)
    }
    if (close) setOpen(false)
  }

  const applyHex = () => {
    const v = hex.trim()
    if (/^#[0-9a-fA-F]{6}$/.test(v)) applyColor(v)
    else if (/^[0-9a-fA-F]{6}$/.test(v)) applyColor(`#${v}`)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="board-color-btn"
        disabled={disabled}
        title={label}
        onClick={toggle}
      >
        <span className="board-color-btn-swatch" style={swatchStyle(currentColor)} />
        <span className="board-color-btn-label">{label}</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="board-color-popover"
            style={{ left: pos.x, top: pos.y }}
            onPointerDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <p className="board-color-popover-title">{label}</p>
            <div className="board-color-popover-swatches">
              {presets.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`board-swatch${c === currentColor ? ' board-swatch--active' : ''}`}
                  style={swatchStyle(c)}
                  title={c}
                  onClick={() => applyColor(c, true)}
                />
              ))}
            </div>
            {customColors.length > 0 && (
              <>
                <div className="board-color-popover-divider" />
                <p className="board-color-popover-sub">Моя палитра</p>
                <div className="board-color-popover-swatches">
                  {customColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`board-swatch board-swatch--custom-saved${c === currentColor ? ' board-swatch--active' : ''}`}
                      style={swatchStyle(c)}
                      title={c}
                      onClick={() => applyColor(c, true)}
                    />
                  ))}
                </div>
              </>
            )}
            <div className="board-color-popover-footer">
              <label className="board-color-rgb" title="Палитра RGB">
                <input
                  type="color"
                  value={rgb}
                  onFocus={() => {
                    lockCloseRef.current = true
                  }}
                  onBlur={() => {
                    window.setTimeout(() => {
                      lockCloseRef.current = false
                    }, 250)
                  }}
                  onChange={(e) => {
                    setRgb(e.target.value)
                    applyColor(e.target.value, false)
                  }}
                />
                RGB
              </label>
              <div className="board-color-hex">
                <input
                  type="text"
                  value={hex}
                  placeholder="#ffffff"
                  onChange={(e) => setHex(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyHex()
                  }}
                />
                <button type="button" className="btn btn-sm" onClick={applyHex}>
                  OK
                </button>
              </div>
              <button
                type="button"
                className="board-palette-add btn btn-sm"
                title="Добавить текущий цвет в палитру"
                onClick={() => onAddToPalette(currentColor)}
              >
                ★
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
