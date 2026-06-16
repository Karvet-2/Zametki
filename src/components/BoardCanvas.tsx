import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { v4 as uuid } from 'uuid'
import type { BoardItem, BoardShapeKind, BoardTableData, BoardTextAlign, BoardToolPrefs, BoardVerticalAlign } from '../types'
import {
  createTableData,
  rectsIntersect,
  scaleTableData,
  tableItemSize,
  BOARD_ACCENT_COLOR,
  BOARD_ITEM_HANDLE_H,
  vAlignToFlex,
} from '../boardHelpers'
import { BoardTableItem } from './BoardTableItem'

export type BoardItemsUpdater = (items: BoardItem[]) => BoardItem[]

export interface BoardSelectionInfo {
  ids: string[]
  hasText: boolean
}

export interface BoardCanvasHandle {
  addTable: (cols: number, rows: number) => void
  addShape: (kind: BoardShapeKind) => void
  setTextColor: (color: string) => void
  setBorderColor: (color: string) => void
  setFontSize: (size: number) => void
  setTextAlign: (align: BoardTextAlign) => void
  setTextVAlign: (align: BoardVerticalAlign) => void
}

interface Props {
  items: BoardItem[]
  onChange: (updater: BoardItemsUpdater) => void
  onSelectionChange?: (info: BoardSelectionInfo) => void
  toolPrefs: BoardToolPrefs
  onToolPrefsPatch: (patch: Partial<BoardToolPrefs>) => void
}

const CANVAS_W = 3200
const CANVAS_H = 2400
const IMAGE_MAX_DIM = 560
const MIN_ZOOM = 0.2
const MAX_ZOOM = 3

type Viewport = { scale: number; x: number; y: number }

function patchItem(items: BoardItem[], id: string, patch: Partial<BoardItem>): BoardItem[] {
  const now = new Date().toISOString()
  return items.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: now } : item))
}

function scaleImageSize(naturalW: number, naturalH: number) {
  const maxSide = Math.max(naturalW, naturalH, 1)
  const scale = maxSide > IMAGE_MAX_DIM ? IMAGE_MAX_DIM / maxSide : 1
  return {
    width: Math.max(24, Math.round(naturalW * scale)),
    height: Math.max(24, Math.round(naturalH * scale)),
  }
}

function clampZoom(scale: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale))
}

function itemStyle(item: BoardItem) {
  const style: React.CSSProperties = {}
  if (item.type === 'text') {
    style.borderColor = item.borderColor ?? BOARD_ACCENT_COLOR
    style.borderWidth = 2
  } else if (item.borderColor) {
    style.borderColor = item.borderColor
    style.borderWidth = 2
  }
  return style
}

function BoardShapeView({
  kind,
  fill,
  stroke,
}: {
  kind: BoardShapeKind
  fill: string
  stroke: string
}) {
  const sw = 2
  switch (kind) {
    case 'circle':
      return (
        <svg className="board-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <circle cx="50" cy="50" r="47" fill={fill} stroke={stroke} strokeWidth={sw} />
        </svg>
      )
    case 'ellipse':
      return (
        <svg className="board-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <ellipse cx="50" cy="50" rx="48" ry="32" fill={fill} stroke={stroke} strokeWidth={sw} />
        </svg>
      )
    case 'triangle':
      return (
        <svg className="board-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="50,4 96,96 4,96" fill={fill} stroke={stroke} strokeWidth={sw} />
        </svg>
      )
    default:
      return (
        <svg className="board-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <rect x="3" y="3" width="94" height="94" rx="4" fill={fill} stroke={stroke} strokeWidth={sw} />
        </svg>
      )
  }
}

function BoardTextItem({
  item,
  autoFocus,
  onFocus,
  onCommit,
}: {
  item: BoardItem
  autoFocus?: boolean
  onFocus: () => void
  onCommit: (content: string) => void
}) {
  const [draft, setDraft] = useState(item.content)
  const draftRef = useRef(draft)
  const savedContentRef = useRef(item.content)
  const onCommitRef = useRef(onCommit)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  draftRef.current = draft
  onCommitRef.current = onCommit
  savedContentRef.current = item.content

  const syncTextareaHeight = useCallback(() => {
    const ta = textareaRef.current
    const body = bodyRef.current
    if (!ta || !body) return
    ta.style.height = '0px'
    const max = body.clientHeight
    ta.style.height = `${Math.min(ta.scrollHeight, max)}px`
  }, [])

  useEffect(() => {
    setDraft(item.content)
    savedContentRef.current = item.content
  }, [item.id])

  useEffect(() => {
    if (!autoFocus) return
    requestAnimationFrame(() => {
      document.getElementById(`board-text-${item.id}`)?.focus()
    })
  }, [autoFocus, item.id])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draftRef.current !== savedContentRef.current) {
        onCommitRef.current(draftRef.current)
      }
    }, 450)
    return () => window.clearTimeout(timer)
  }, [draft])

  useLayoutEffect(() => {
    syncTextareaHeight()
  }, [draft, item.fontSize, item.width, item.height, syncTextareaHeight])

  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const ro = new ResizeObserver(() => syncTextareaHeight())
    ro.observe(body)
    return () => ro.disconnect()
  }, [syncTextareaHeight])

  return (
    <div
      ref={bodyRef}
      className="board-text-body"
      style={{ justifyContent: vAlignToFlex(item.textVAlign ?? 'top') }}
    >
      <textarea
        ref={textareaRef}
        id={`board-text-${item.id}`}
        className="board-item-text"
        placeholder="Напишите что-нибудь…"
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        value={draft}
        style={{
          ...(item.textColor ? { color: item.textColor } : { color: BOARD_ACCENT_COLOR }),
          ...(item.fontSize ? { fontSize: item.fontSize } : {}),
          textAlign: item.textAlign ?? 'left',
        }}
        onFocus={onFocus}
        onBlur={() => {
          if (draft !== savedContentRef.current) onCommit(draft)
        }}
        onChange={(e) => setDraft(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      />
    </div>
  )
}

export const BoardCanvas = forwardRef<BoardCanvasHandle, Props>(function BoardCanvas(
  { items, onChange, onSelectionChange, toolPrefs, onToolPrefsPatch },
  ref
) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const lastPointRef = useRef({ x: 120, y: 120 })
  const [focusTextId, setFocusTextId] = useState<string | null>(null)
  const viewportRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 })

  const dragRef = useRef<{
    ids: string[]
    startX: number
    startY: number
    origins: { id: string; x: number; y: number }[]
  } | null>(null)
  const panRef = useRef<{
    startX: number
    startY: number
    panX: number
    panY: number
  } | null>(null)
  const resizeRef = useRef<{
    id: string
    startX: number
    startY: number
    startW: number
    startH: number
    isTable: boolean
    aspect: number
  } | null>(null)
  const marqueeRef = useRef<{ sx: number; sy: number } | null>(null)
  const pendingMultiDragRef = useRef<Record<string, { x: number; y: number }> | null>(null)
  const pendingResizeRef = useRef<{ id: string; width: number; height: number; tableData?: BoardTableData } | null>(
    null
  )
  const itemsRef = useRef(items)
  const marqueeBoxRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  itemsRef.current = items

  const [viewport, setViewport] = useState<Viewport>({ scale: 1, x: 0, y: 0 })
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isPanning, setIsPanning] = useState(false)
  const [liveMultiDrag, setLiveMultiDrag] = useState<Record<string, { x: number; y: number }> | null>(null)
  const [liveResize, setLiveResize] = useState<{
    id: string
    width: number
    height: number
    tableData?: BoardTableData
  } | null>(null)
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)

  viewportRef.current = viewport

  const notifySelection = useCallback(
    (ids: Set<string>) => {
      const list = itemsRef.current
      const hasText = list.some((item) => ids.has(item.id) && item.type === 'text')
      onSelectionChange?.({ ids: [...ids], hasText })
    },
    [onSelectionChange]
  )

  const selectOne = useCallback(
    (id: string | null) => {
      const next = id ? new Set([id]) : new Set<string>()
      setSelectedIds(next)
      notifySelection(next)
    },
    [notifySelection]
  )

  const mutate = useCallback((updater: BoardItemsUpdater) => {
    onChangeRef.current(updater)
  }, [])

  const setViewportState = useCallback((next: Viewport) => {
    viewportRef.current = next
    setViewport(next)
  }, [])

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const surface = surfaceRef.current
    if (!surface) return { x: 0, y: 0 }
    const rect = surface.getBoundingClientRect()
    const { scale, x, y } = viewportRef.current
    return {
      x: Math.max(0, Math.round((clientX - rect.left - x) / scale)),
      y: Math.max(0, Math.round((clientY - rect.top - y) / scale)),
    }
  }, [])

  const viewportCenter = useCallback(() => {
    const surface = surfaceRef.current
    if (!surface) return lastPointRef.current
    const rect = surface.getBoundingClientRect()
    return screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
  }, [screenToWorld])

  const isBackgroundTarget = (target: EventTarget | null) => {
    const node = target as Node
    return node === surfaceRef.current || node === canvasRef.current
  }

  const isBoardFocused = () => {
    const active = document.activeElement
    if (!active || !wrapRef.current) return false
    return wrapRef.current.contains(active)
  }

  const removeSelected = useCallback(() => {
    if (selectedIds.size === 0) return
    const ids = selectedIds
    mutate((list) => list.filter((i) => !ids.has(i.id)))
    selectOne(null)
  }, [mutate, selectOne, selectedIds])

  const addTextItem = useCallback(
    (x: number, y: number) => {
      const id = uuid()
      const item: BoardItem = {
        id,
        type: 'text',
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        width: 220,
        height: 120,
        content: '',
        textColor: toolPrefs.lastTextColor ?? BOARD_ACCENT_COLOR,
        borderColor: toolPrefs.lastBorderColor ?? BOARD_ACCENT_COLOR,
        fontSize: toolPrefs.lastFontSize ?? 14,
        textAlign: toolPrefs.lastTextAlign ?? 'left',
        textVAlign: toolPrefs.lastTextVAlign ?? 'top',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setFocusTextId(id)
      mutate((list) => [...list, item])
      selectOne(id)
    },
    [mutate, selectOne, toolPrefs]
  )

  const addTableItem = useCallback(
    (cols: number, rows: number, atX?: number, atY?: number) => {
      const tableData = createTableData(cols, rows)
      const size = tableItemSize(tableData)
      const pt = atX != null && atY != null ? { x: atX, y: atY } : viewportCenter()
      const item: BoardItem = {
        id: uuid(),
        type: 'table',
        x: pt.x,
        y: pt.y,
        width: size.width,
        height: size.height,
        content: '',
        tableData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      mutate((list) => [...list, item])
      selectOne(item.id)
    },
    [mutate, selectOne, viewportCenter]
  )

  const addShapeItem = useCallback(
    (kind: BoardShapeKind) => {
      const pt = viewportCenter()
      const item: BoardItem = {
        id: uuid(),
        type: 'shape',
        shapeKind: kind,
        x: pt.x,
        y: pt.y,
        width: kind === 'ellipse' ? 160 : 120,
        height: kind === 'ellipse' ? 100 : 120,
        content: '',
        fillColor: 'rgba(96, 165, 250, 0.35)',
        borderColor: '#60a5fa',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      mutate((list) => [...list, item])
      selectOne(item.id)
    },
    [mutate, selectOne, viewportCenter]
  )

  useImperativeHandle(
    ref,
    () => ({
      addTable: (cols, rows) => addTableItem(cols, rows),
      addShape: (kind) => addShapeItem(kind),
      setTextColor: (color) => {
        if (selectedIds.size === 0) return
        mutate((list) =>
          list.map((item) =>
            selectedIds.has(item.id) && item.type === 'text'
              ? { ...item, textColor: color, updatedAt: new Date().toISOString() }
              : item
          )
        )
      },
      setBorderColor: (color) => {
        if (selectedIds.size === 0) return
        mutate((list) =>
          list.map((item) =>
            selectedIds.has(item.id) && item.type === 'text'
              ? { ...item, borderColor: color, updatedAt: new Date().toISOString() }
              : item
          )
        )
      },
      setFontSize: (size) => {
        if (selectedIds.size === 0) return
        mutate((list) =>
          list.map((item) =>
            selectedIds.has(item.id) && item.type === 'text'
              ? { ...item, fontSize: size, updatedAt: new Date().toISOString() }
              : item
          )
        )
      },
      setTextAlign: (align) => {
        if (selectedIds.size === 0) return
        mutate((list) =>
          list.map((item) =>
            selectedIds.has(item.id) && item.type === 'text'
              ? { ...item, textAlign: align, updatedAt: new Date().toISOString() }
              : item
          )
        )
      },
      setTextVAlign: (align) => {
        if (selectedIds.size === 0) return
        mutate((list) =>
          list.map((item) =>
            selectedIds.has(item.id) && item.type === 'text'
              ? { ...item, textVAlign: align, updatedAt: new Date().toISOString() }
              : item
          )
        )
      },
    }),
    [addShapeItem, addTableItem, mutate, selectedIds]
  )

  const addImageItem = useCallback(
    (dataUrl: string, naturalW: number, naturalH: number, atX: number, atY: number) => {
      const { width, height } = scaleImageSize(naturalW, naturalH)
      const item: BoardItem = {
        id: uuid(),
        type: 'image',
        x: Math.max(0, Math.round(atX)),
        y: Math.max(0, Math.round(atY)),
        width,
        height,
        content: '',
        imageData: dataUrl,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      mutate((list) => [...list, item])
      selectOne(item.id)
    },
    [mutate, selectOne]
  )

  const loadImageFile = useCallback(
    (file: File, atX: number, atY: number) => {
      if (!file.type.startsWith('image/')) return
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        const img = new Image()
        img.onload = () => addImageItem(dataUrl, img.naturalWidth, img.naturalHeight, atX, atY)
        img.src = dataUrl
      }
      reader.readAsDataURL(file)
    },
    [addImageItem]
  )

  const pasteImageAt = useCallback(
    (file: File) => {
      loadImageFile(file, lastPointRef.current.x, lastPointRef.current.y)
    },
    [loadImageFile]
  )

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      if (!isBoardFocused()) return
      const clipItems = e.clipboardData?.items
      if (!clipItems) return
      for (const entry of clipItems) {
        if (entry.type.startsWith('image/')) {
          e.preventDefault()
          const file = entry.getAsFile()
          if (file) pasteImageAt(file)
          return
        }
      }
    },
    [pasteImageAt]
  )

  useEffect(() => {
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [handlePaste])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isBoardFocused()) return
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      const tag = (document.activeElement?.tagName ?? '').toLowerCase()
      if (tag === 'textarea' || tag === 'input') return
      e.preventDefault()
      removeSelected()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [removeSelected])

  useEffect(() => {
    const el = surfaceRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const { scale, x, y } = viewportRef.current
      const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08
      const newScale = clampZoom(scale * factor)
      const wx = (mx - x) / scale
      const wy = (my - y) / scale
      setViewportState({
        scale: newScale,
        x: mx - wx * newScale,
        y: my - wy * newScale,
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [setViewportState])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const scale = viewportRef.current.scale
      const surface = surfaceRef.current
      const sRect = surface?.getBoundingClientRect()

      const mq = marqueeRef.current
      if (mq && sRect) {
        const x2 = e.clientX - sRect.left
        const y2 = e.clientY - sRect.top
        const box = { x1: mq.sx, y1: mq.sy, x2, y2 }
        marqueeBoxRef.current = box
        setMarquee(box)
        return
      }

      const pan = panRef.current
      if (pan) {
        setViewportState({
          ...viewportRef.current,
          x: pan.panX + (e.clientX - pan.startX),
          y: pan.panY + (e.clientY - pan.startY),
        })
        return
      }

      const resize = resizeRef.current
      if (resize) {
        let dw = (e.clientX - resize.startX) / scale
        let dh = (e.clientY - resize.startY) / scale
        if (e.shiftKey) {
          const d = Math.abs(dw) >= Math.abs(dh) ? dw : dh
          dw = d
          dh = d * resize.aspect
        }
        let width = Math.max(80, Math.round(resize.startW + dw))
        let height = Math.max(48, Math.round(resize.startH + dh))
        const item = itemsRef.current.find((i) => i.id === resize.id)
        const patch: typeof pendingResizeRef.current = { id: resize.id, width, height }
        if (resize.isTable && item?.tableData) {
          const scaled = scaleTableData(item.tableData, width, height - BOARD_ITEM_HANDLE_H)
          const size = tableItemSize(scaled)
          patch.tableData = scaled
          patch.width = size.width
          patch.height = size.height
        }
        pendingResizeRef.current = patch
        setLiveResize(patch)
        return
      }

      const drag = dragRef.current
      if (!drag) return
      const dx = (e.clientX - drag.startX) / scale
      const dy = (e.clientY - drag.startY) / scale
      const next: Record<string, { x: number; y: number }> = {}
      for (const o of drag.origins) {
        next[o.id] = {
          x: Math.max(0, Math.round(o.x + dx)),
          y: Math.max(0, Math.round(o.y + dy)),
        }
      }
      pendingMultiDragRef.current = next
      setLiveMultiDrag(next)
    }

    const onUp = () => {
      const box = marqueeBoxRef.current
      if (marqueeRef.current && box) {
        const { scale, x, y } = viewportRef.current
        const wx1 = (Math.min(box.x1, box.x2) - x) / scale
        const wy1 = (Math.min(box.y1, box.y2) - y) / scale
        const wx2 = (Math.max(box.x1, box.x2) - x) / scale
        const wy2 = (Math.max(box.y1, box.y2) - y) / scale
        const hits = new Set<string>()
        for (const item of itemsRef.current) {
          if (rectsIntersect(item.x, item.y, item.width, item.height, wx1, wy1, wx2 - wx1, wy2 - wy1)) {
            hits.add(item.id)
          }
        }
        setSelectedIds(hits)
        notifySelection(hits)
        marqueeRef.current = null
        marqueeBoxRef.current = null
        setMarquee(null)
      }

      const pendingResize = pendingResizeRef.current
      if (pendingResize) {
        mutate((list) =>
          patchItem(list, pendingResize.id, {
            width: pendingResize.width,
            height: pendingResize.height,
            ...(pendingResize.tableData ? { tableData: pendingResize.tableData } : {}),
          })
        )
        pendingResizeRef.current = null
        setLiveResize(null)
      }

      const pendingDrag = pendingMultiDragRef.current
      if (pendingDrag) {
        mutate((list) =>
          list.map((item) => {
            const p = pendingDrag[item.id]
            return p ? { ...item, x: p.x, y: p.y, updatedAt: new Date().toISOString() } : item
          })
        )
        pendingMultiDragRef.current = null
        setLiveMultiDrag(null)
      }

      dragRef.current = null
      panRef.current = null
      resizeRef.current = null
      setIsPanning(false)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [mutate, notifySelection, setViewportState])

  const onSurfacePointerDown = (e: React.PointerEvent) => {
    if (!isBackgroundTarget(e.target)) return

    const pt = screenToWorld(e.clientX, e.clientY)
    lastPointRef.current = pt

    if (e.button === 0 && e.shiftKey) {
      e.preventDefault()
      const surface = surfaceRef.current
      if (!surface) return
      const rect = surface.getBoundingClientRect()
      marqueeRef.current = { sx: e.clientX - rect.left, sy: e.clientY - rect.top }
      setMarquee({
        x1: e.clientX - rect.left,
        y1: e.clientY - rect.top,
        x2: e.clientX - rect.left,
        y2: e.clientY - rect.top,
      })
      return
    }

    if (e.button !== 0) return

    if (e.ctrlKey) {
      e.preventDefault()
      panRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: viewportRef.current.x,
        panY: viewportRef.current.y,
      }
      setIsPanning(true)
      selectOne(null)
      return
    }

    selectOne(null)
  }

  const onSurfaceDoubleClick = (e: React.MouseEvent) => {
    if (!isBackgroundTarget(e.target)) return
    e.preventDefault()
    e.stopPropagation()
    const pt = screenToWorld(e.clientX, e.clientY)
    lastPointRef.current = pt
    addTextItem(pt.x, pt.y)
  }

  const startDrag = (id: string, e: React.PointerEvent, item: BoardItem) => {
    if (e.ctrlKey || e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    const ids =
      selectedIds.has(id) && selectedIds.size > 1 ? [...selectedIds] : [id]
    if (!selectedIds.has(id)) selectOne(id)
    const origins = ids.map((iid) => {
      const it = items.find((i) => i.id === iid) ?? item
      const live = liveMultiDrag?.[iid]
      return { id: iid, x: live?.x ?? it.x, y: live?.y ?? it.y }
    })
    dragRef.current = { ids, startX: e.clientX, startY: e.clientY, origins }
  }

  const startResize = (id: string, e: React.PointerEvent, item: BoardItem) => {
    if (e.button !== 0 && e.button !== 2) return
    e.stopPropagation()
    e.preventDefault()
    const live = liveResize?.id === id ? liveResize : null
    const startW = live?.width ?? item.width
    const startH = live?.height ?? item.height
    resizeRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      startW,
      startH,
      isTable: item.type === 'table',
      aspect: startW > 0 ? startH / startW : 1,
    }
    selectOne(id)
  }

  const removeItem = (id: string) => {
    mutate((list) => list.filter((i) => i.id !== id))
    if (selectedIds.has(id)) {
      const next = new Set(selectedIds)
      next.delete(id)
      setSelectedIds(next)
      notifySelection(next)
    }
  }

  const resetZoom = () => setViewportState({ scale: 1, x: 0, y: 0 })

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const pt = screenToWorld(e.clientX, e.clientY)
    lastPointRef.current = pt
    const file = e.dataTransfer.files[0]
    if (file) loadImageFile(file, pt.x, pt.y)
  }

  const zoomLabel = `${Math.round(viewport.scale * 100)}%`

  const renderItem = (item: BoardItem) => {
    const livePos = liveMultiDrag?.[item.id]
    const pos = livePos ? { x: livePos.x, y: livePos.y } : { x: item.x, y: item.y }
    const live =
      liveResize?.id === item.id
        ? liveResize
        : null
    const w = live?.width ?? item.width
    const h = live?.height ?? item.height
    const selected = selectedIds.has(item.id)
    const td = live?.tableData ?? item.tableData

    return (
      <article
        key={item.id}
        className={`board-item board-item--${item.type}${selected ? ' board-item--selected' : ''}`}
        style={{
          left: pos.x,
          top: pos.y,
          width: w,
          ...(item.type === 'text' || item.type === 'table' ? { height: h } : {}),
          ...itemStyle(item),
        }}
        onPointerDown={(e) => {
          if (e.button === 2) return
          if (!e.ctrlKey) e.stopPropagation()
          if (e.shiftKey) {
            const next = new Set(selectedIds)
            if (next.has(item.id)) next.delete(item.id)
            else next.add(item.id)
            setSelectedIds(next)
            notifySelection(next)
          } else if (!selectedIds.has(item.id)) {
            selectOne(item.id)
          }
        }}
      >
        <header
          className="board-item-handle"
          onPointerDown={(e) => startDrag(item.id, e, item)}
          title="Перетащить"
        >
          <span className="board-item-grip" aria-hidden />
          <button
            type="button"
            className="board-item-delete btn-icon btn-danger"
            title="Удалить"
            onClick={() => removeItem(item.id)}
          >
            ×
          </button>
        </header>

        {item.type === 'text' && (
          <>
            <BoardTextItem
              item={item}
              autoFocus={focusTextId === item.id}
              onFocus={() => {
                setFocusTextId(null)
                selectOne(item.id)
              }}
              onCommit={(content) => {
                mutate((list) => {
                  const current = list.find((i) => i.id === item.id)
                  if (!current || current.content === content) return list
                  return patchItem(list, item.id, { content })
                })
              }}
            />
            {selected && (
              <span
                className="board-item-resize"
                onPointerDown={(e) => startResize(item.id, e, item)}
                onContextMenu={(e) => e.preventDefault()}
                title="Размер · удерживайте Shift для равномерного масштаба"
                aria-hidden
              />
            )}
          </>
        )}

        {item.type === 'table' && td && (
          <>
            <BoardTableItem
              item={{ ...item, tableData: td, width: w, height: h }}
              selected={selected}
              viewportScale={viewport.scale}
              toolPrefs={toolPrefs}
              onFocus={() => selectOne(item.id)}
              onPatch={(patch) => mutate((list) => patchItem(list, item.id, patch))}
              onPatchTable={(tableData) => {
                const size = tableItemSize(tableData)
                mutate((list) =>
                  patchItem(list, item.id, {
                    tableData,
                    width: size.width,
                    height: size.height,
                  })
                )
              }}
              onToolPrefsPatch={onToolPrefsPatch}
            />
            {selected && (
              <span
                className="board-item-resize"
                title="Размер · удерживайте Shift для равномерного масштаба"
                onPointerDown={(e) => startResize(item.id, e, item)}
                onContextMenu={(e) => e.preventDefault()}
                aria-hidden
              />
            )}
          </>
        )}

        {item.type === 'shape' && (
          <>
            <div className="board-shape-body" style={{ width: w, height: h }}>
              <BoardShapeView
                kind={item.shapeKind ?? 'rect'}
                fill={item.fillColor ?? 'rgba(96, 165, 250, 0.35)'}
                stroke={item.borderColor ?? '#60a5fa'}
              />
            </div>
            {selected && (
              <span
                className="board-item-resize"
                onPointerDown={(e) => startResize(item.id, e, item)}
                onContextMenu={(e) => e.preventDefault()}
                title="Размер · удерживайте Shift для равномерного масштаба"
                aria-hidden
              />
            )}
          </>
        )}

        {item.type === 'image' && item.imageData && (
          <div className="board-item-image-wrap" style={{ width: w, height: h }}>
            <img
              className="board-item-image"
              src={item.imageData}
              alt=""
              draggable={false}
              width={w}
              height={h}
            />
            {selected && (
              <span
                className="board-item-resize"
                onPointerDown={(e) => startResize(item.id, e, item)}
                onContextMenu={(e) => e.preventDefault()}
                title="Размер · удерживайте Shift для равномерного масштаба"
                aria-hidden
              />
            )}
          </div>
        )}
      </article>
    )
  }

  return (
    <div className="board-wrap" ref={wrapRef}>
      <div className="board-toolbar">
        <span className="board-toolbar-hint">
          Двойной клик — текст · Shift+ЛКМ — выделение · Delete — удалить · Ctrl+колёсико — масштаб
        </span>
        <span className="board-zoom-label">{zoomLabel}</span>
        <button type="button" className="btn" onClick={resetZoom} title="Сбросить масштаб">
          100%
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            surfaceRef.current?.focus()
            fileInputRef.current?.click()
          }}
        >
          + Картинка
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) loadImageFile(file, lastPointRef.current.x, lastPointRef.current.y)
            e.target.value = ''
          }}
        />
      </div>
      <div
        ref={surfaceRef}
        className={`board-surface${isPanning ? ' board-surface--panning' : ''}${marquee ? ' board-surface--selecting' : ''}`}
        tabIndex={0}
        onPointerDown={onSurfacePointerDown}
        onDoubleClick={onSurfaceDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      >
        {marquee && (
          <div
            className="board-marquee"
            style={{
              left: Math.min(marquee.x1, marquee.x2),
              top: Math.min(marquee.y1, marquee.y2),
              width: Math.abs(marquee.x2 - marquee.x1),
              height: Math.abs(marquee.y2 - marquee.y1),
            }}
          />
        )}
        <div
          ref={canvasRef}
          className="board-canvas"
          style={{
            width: CANVAS_W,
            height: CANVAS_H,
            transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`,
          }}
        >
          {items.map(renderItem)}
        </div>
      </div>
    </div>
  )
})
