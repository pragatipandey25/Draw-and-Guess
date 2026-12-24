import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Eraser, Eye, Pencil, Trash2, Undo2 } from 'lucide-react'
import {
  BRUSH_SIZE_PRESETS,
  CANVAS_BACKGROUND,
  CANVAS_LOGICAL_HEIGHT,
  CANVAS_LOGICAL_WIDTH,
  DEFAULT_BRUSH_COLOR,
  DEFAULT_BRUSH_SIZE,
  DRAW_COLOR_PALETTE,
  ERASER_COLOR,
  MAX_BRUSH_SIZE,
  MIN_BRUSH_SIZE,
} from '../constants/drawing.ts'
import { getSocket } from '../services/socket.ts'
import type {
  DrawClearedPayload,
  DrawErrorPayload,
  DrawPoint,
  DrawStatePayload,
  DrawStroke,
  DrawStrokePayload,
  DrawTool,
  SocketAck,
} from '../types/index.ts'

interface DrawingCanvasProps {
  roomCode: string
  canDraw: boolean
  drawerUsername: string | null
  turnKey: string
  isSubscribed: boolean
}

const MIN_EMIT_INTERVAL_MS = 10

function createStrokeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function drawStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  stroke: DrawStroke,
): void {
  const fromX = stroke.from.x * CANVAS_LOGICAL_WIDTH
  const fromY = stroke.from.y * CANVAS_LOGICAL_HEIGHT
  const toX = stroke.to.x * CANVAS_LOGICAL_WIDTH
  const toY = stroke.to.y * CANVAS_LOGICAL_HEIGHT

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = stroke.tool === 'eraser' ? ERASER_COLOR : stroke.color
  ctx.lineWidth = stroke.size

  ctx.beginPath()
  ctx.moveTo(fromX, fromY)
  if (fromX === toX && fromY === toY) {
    ctx.lineTo(toX + 0.01, toY)
  } else {
    ctx.lineTo(toX, toY)
  }
  ctx.stroke()
  ctx.restore()
}

function resetCanvasBackground(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.fillStyle = CANVAS_BACKGROUND
  ctx.fillRect(0, 0, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT)
  ctx.restore()
}

export function DrawingCanvas({
  roomCode,
  canDraw,
  drawerUsername,
  turnKey,
  isSubscribed,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const strokesRef = useRef<DrawStroke[]>([])
  const isDrawingRef = useRef(false)
  const lastPointRef = useRef<DrawPoint | null>(null)
  const lastEmitTimeRef = useRef(0)
  const activeStrokeIdRef = useRef<string | null>(null)

  const [tool, setTool] = useState<DrawTool>('pencil')
  const [color, setColor] = useState<string>(DEFAULT_BRUSH_COLOR)
  const [brushSize, setBrushSize] = useState<number>(DEFAULT_BRUSH_SIZE)
  const [drawError, setDrawError] = useState<string | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [isUndoing, setIsUndoing] = useState(false)

  const getContext = useCallback((): CanvasRenderingContext2D | null => {
    const canvas = canvasRef.current
    if (!canvas) {
      return null
    }
    return canvas.getContext('2d')
  }, [])

  const redrawAll = useCallback(() => {
    const ctx = getContext()
    if (!ctx) {
      return
    }
    resetCanvasBackground(ctx)
    for (const stroke of strokesRef.current) {
      drawStrokeOnContext(ctx, stroke)
    }
  }, [getContext])

  const clearLocalCanvas = useCallback(() => {
    strokesRef.current = []
    isDrawingRef.current = false
    lastPointRef.current = null
    activeStrokeIdRef.current = null
    const ctx = getContext()
    if (ctx) {
      resetCanvasBackground(ctx)
    }
  }, [getContext])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(CANVAS_LOGICAL_WIDTH * dpr)
    canvas.height = Math.round(CANVAS_LOGICAL_HEIGHT * dpr)

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    redrawAll()

    return () => {
      isDrawingRef.current = false
      lastPointRef.current = null
    }
  }, [redrawAll])

  useEffect(() => {
    clearLocalCanvas()
  }, [turnKey, clearLocalCanvas])

  useEffect(() => {
    if (!canDraw) {
      isDrawingRef.current = false
      lastPointRef.current = null
    }
  }, [canDraw])

  useEffect(() => {
    if (!roomCode) {
      return
    }

    const socket = getSocket()

    const handleRemoteStroke = (payload: DrawStrokePayload) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      strokesRef.current.push(payload.stroke)
      const ctx = getContext()
      if (ctx) {
        drawStrokeOnContext(ctx, payload.stroke)
      }
    }

    const handleRemoteCleared = (payload: DrawClearedPayload) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      clearLocalCanvas()
      setDrawError(null)
    }

    const handleRemoteState = (payload: DrawStatePayload) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      strokesRef.current = [...payload.strokes]
      redrawAll()
      setCanUndo(payload.canUndo ?? payload.strokes.length > 0)
      setIsUndoing(false)
    }

    const handleDrawError = (payload: DrawErrorPayload) => {
      setDrawError(payload.message)
    }

    socket.on('draw:stroke', handleRemoteStroke)
    socket.on('draw:cleared', handleRemoteCleared)
    socket.on('draw:state', handleRemoteState)
    socket.on('draw:error', handleDrawError)

    return () => {
      socket.off('draw:stroke', handleRemoteStroke)
      socket.off('draw:cleared', handleRemoteCleared)
      socket.off('draw:state', handleRemoteState)
      socket.off('draw:error', handleDrawError)
    }
  }, [roomCode, getContext, clearLocalCanvas, redrawAll])

  useEffect(() => {
    if (!roomCode || !isSubscribed) {
      return
    }
    const socket = getSocket()
    if (socket.connected) {
      socket.emit('draw:sync', { roomCode })
    }
  }, [roomCode, isSubscribed])

  const getNormalizedPoint = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): DrawPoint | null => {
    const canvas = canvasRef.current
    if (!canvas) {
      return null
    }

    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) {
      return null
    }

    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))

    return {
      x: Math.round(x * 10000) / 10000,
      y: Math.round(y * 10000) / 10000,
    }
  }

  const commitStroke = (from: DrawPoint, to: DrawPoint, strokeId: string) => {
    const stroke: DrawStroke = {
      from,
      to,
      color: tool === 'eraser' ? ERASER_COLOR : color,
      size: brushSize,
      tool,
      strokeId,
    }

    strokesRef.current.push(stroke)
    setCanUndo(true)
    const ctx = getContext()
    if (ctx) {
      drawStrokeOnContext(ctx, stroke)
    }

    const socket = getSocket()
    socket.emit(
      'draw:stroke',
      { roomCode, stroke },
      (ack?: SocketAck) => {
        if (ack && !ack.ok && ack.code !== 'RATE_LIMITED' && ack.message) {
          setDrawError(ack.message)
        }
      },
    )
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || event.button !== 0) {
      return
    }

    const point = getNormalizedPoint(event)
    if (!point) {
      return
    }

    const strokeId = createStrokeId()
    setDrawError(null)
    event.currentTarget.setPointerCapture(event.pointerId)
    isDrawingRef.current = true
    activeStrokeIdRef.current = strokeId
    lastPointRef.current = point
    lastEmitTimeRef.current = performance.now()
    commitStroke(point, point, strokeId)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !isDrawingRef.current || !lastPointRef.current || !activeStrokeIdRef.current) {
      return
    }

    const now = performance.now()
    if (now - lastEmitTimeRef.current < MIN_EMIT_INTERVAL_MS) {
      return
    }

    const nextPoint = getNormalizedPoint(event)
    if (!nextPoint) {
      return
    }

    const prevPoint = lastPointRef.current
    if (prevPoint.x === nextPoint.x && prevPoint.y === nextPoint.y) {
      return
    }

    lastEmitTimeRef.current = now
    lastPointRef.current = nextPoint
    commitStroke(prevPoint, nextPoint, activeStrokeIdRef.current)
  }

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) {
      return
    }

    const prevPoint = lastPointRef.current
    const strokeId = activeStrokeIdRef.current
    const endPoint = getNormalizedPoint(event)
    if (
      canDraw &&
      prevPoint &&
      strokeId &&
      endPoint &&
      (prevPoint.x !== endPoint.x || prevPoint.y !== endPoint.y)
    ) {
      commitStroke(prevPoint, endPoint, strokeId)
    }

    isDrawingRef.current = false
    lastPointRef.current = null
    activeStrokeIdRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleUndo = () => {
    if (!canDraw || !canUndo || isUndoing) {
      return
    }

    setDrawError(null)
    setIsUndoing(true)

    const socket = getSocket()
    socket.emit(
      'draw:undo',
      { roomCode },
      (ack?: SocketAck<{ undone: boolean; count: number; canUndo: boolean }>) => {
        setIsUndoing(false)
        if (!ack) {
          return
        }
        if (!ack.ok) {
          if (ack.message) {
            setDrawError(ack.message)
          }
          return
        }
        if (ack.data) {
          setCanUndo(ack.data.canUndo)
        }
      },
    )
  }

  const handleClearCanvas = () => {
    if (!canDraw) {
      return
    }

    const hadStrokes = strokesRef.current.length > 0
    setDrawError(null)
    clearLocalCanvas()
    if (hadStrokes) {
      setCanUndo(true)
    }

    const socket = getSocket()
    socket.emit('draw:clear', { roomCode }, (ack?: SocketAck) => {
      if (ack && !ack.ok && ack.message) {
        setDrawError(ack.message)
      }
    })
  }

  return (
    <div className="w-full space-y-3">
      <div className="relative overflow-hidden rounded-2xl border-3 border-sky-200 bg-white shadow-md shadow-sky-100">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          aria-label={
            canDraw
              ? 'Drawing canvas — click and drag to draw'
              : `Drawing canvas — watching ${drawerUsername ?? 'drawer'}`
          }
          className={`block aspect-[4/3] w-full touch-none select-none ${
            canDraw
              ? tool === 'eraser'
                ? 'cursor-cell'
                : 'cursor-crosshair'
              : 'cursor-default'
          }`}
        />

        {!canDraw && (
          <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-violet-500/95 px-3 py-1 text-xs font-bold text-white shadow-md">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Watching {drawerUsername ?? 'drawer'}
          </div>
        )}
      </div>

      {drawError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
        >
          {drawError}
        </p>
      )}

      {canDraw ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-sky-200 bg-gradient-to-r from-sky-50 via-violet-50 to-amber-50 p-2.5 shadow-sm sm:gap-3 sm:p-3">
          <div className="order-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('pencil')}
              aria-pressed={tool === 'pencil'}
              className={`btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-3 px-3 py-1.5 text-xs font-bold ${
                tool === 'pencil'
                  ? 'border-sky-700 bg-sky-500 text-white'
                  : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Pencil
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              aria-pressed={tool === 'eraser'}
              className={`btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-3 px-3 py-1.5 text-xs font-bold ${
                tool === 'eraser'
                  ? 'border-violet-700 bg-violet-500 text-white'
                  : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              Eraser
            </button>
          </div>

          <div
            className="order-3 flex w-full flex-wrap items-center gap-1.5 sm:order-2 sm:w-auto"
            aria-label="Color palette"
          >
            {DRAW_COLOR_PALETTE.map((swatch) => {
              const selected = tool === 'pencil' && color === swatch
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    setColor(swatch)
                    setTool('pencil')
                  }}
                  aria-label={`Select color ${swatch}`}
                  aria-pressed={selected}
                  className={`h-7 w-7 rounded-full border-2 shadow-sm transition ${
                    selected
                      ? 'scale-115 border-slate-800 ring-2 ring-white'
                      : 'border-white hover:scale-110'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              )
            })}
            <label
              className={`relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 shadow-sm transition hover:scale-110 ${
                tool === 'pencil' &&
                !(DRAW_COLOR_PALETTE as readonly string[]).includes(color)
                  ? 'scale-115 border-slate-800 ring-2 ring-white'
                  : 'border-white ring-1 ring-slate-200'
              }`}
              style={{
                background:
                  tool === 'pencil' &&
                  !(DRAW_COLOR_PALETTE as readonly string[]).includes(color)
                    ? color
                    : 'conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
              }}
              title="Custom color"
            >
              <span className="sr-only">Custom color picker</span>
              <span
                aria-hidden="true"
                className="pointer-events-none flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white/90 text-[10px] font-black leading-none text-slate-700 shadow-xs"
              >
                +
              </span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value.toUpperCase())
                  setTool('pencil')
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>

          <div className="order-4 flex w-full flex-wrap items-center justify-between gap-2 sm:order-3 sm:w-auto sm:justify-start">
            <div className="flex items-center gap-1">
              {BRUSH_SIZE_PRESETS.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setBrushSize(size)}
                  aria-label={`Brush size ${size}px`}
                  aria-pressed={brushSize === size}
                  className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 transition ${
                    brushSize === size
                      ? 'border-sky-500 bg-sky-100 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-sky-300'
                  }`}
                >
                  <span
                    className="block rounded-full"
                    style={{
                      backgroundColor: tool === 'eraser' ? '#94a3b8' : color,
                      width: `${Math.max(4, Math.min(18, size))}px`,
                      height: `${Math.max(4, Math.min(18, size))}px`,
                    }}
                  />
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <span className="sr-only">Brush size slider</span>
              <input
                type="range"
                min={MIN_BRUSH_SIZE}
                max={MAX_BRUSH_SIZE}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 accent-sky-500"
              />
              <span className="w-8 font-mono text-[11px] font-bold text-slate-700">
                {brushSize}px
              </span>
            </label>
          </div>

          <div className="order-2 flex items-center gap-1.5 sm:order-4">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canDraw || !canUndo || isUndoing}
              aria-label="Undo last stroke"
              title="Undo last stroke"
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-3 border-amber-600 bg-amber-400 px-3 py-1.5 text-xs font-bold text-amber-950 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-3 border-rose-600 bg-rose-400 px-3 py-1.5 text-xs font-bold text-white shadow-sm"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-violet-50 px-3 py-2 text-center text-xs font-bold text-violet-700 ring-1 ring-violet-200">
          {drawerUsername ?? 'The drawer'} is sketching — guess the word before time runs out!
        </p>
      )}
    </div>
  )
}
