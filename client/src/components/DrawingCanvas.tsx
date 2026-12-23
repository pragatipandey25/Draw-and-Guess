import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Eraser, Eye, Pencil, Trash2 } from 'lucide-react'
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

  const [tool, setTool] = useState<DrawTool>('pencil')
  const [color, setColor] = useState<string>(DEFAULT_BRUSH_COLOR)
  const [brushSize, setBrushSize] = useState<number>(DEFAULT_BRUSH_SIZE)
  const [drawError, setDrawError] = useState<string | null>(null)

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

  const commitStroke = (from: DrawPoint, to: DrawPoint) => {
    const stroke: DrawStroke = {
      from,
      to,
      color: tool === 'eraser' ? ERASER_COLOR : color,
      size: brushSize,
      tool,
    }

    strokesRef.current.push(stroke)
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

    setDrawError(null)
    event.currentTarget.setPointerCapture(event.pointerId)
    isDrawingRef.current = true
    lastPointRef.current = point
    lastEmitTimeRef.current = performance.now()
    commitStroke(point, point)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !isDrawingRef.current || !lastPointRef.current) {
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
    commitStroke(prevPoint, nextPoint)
  }

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) {
      return
    }

    const prevPoint = lastPointRef.current
    const endPoint = getNormalizedPoint(event)
    if (
      canDraw &&
      prevPoint &&
      endPoint &&
      (prevPoint.x !== endPoint.x || prevPoint.y !== endPoint.y)
    ) {
      commitStroke(prevPoint, endPoint)
    }

    isDrawingRef.current = false
    lastPointRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleClearCanvas = () => {
    if (!canDraw) {
      return
    }

    setDrawError(null)
    clearLocalCanvas()

    const socket = getSocket()
    socket.emit('draw:clear', { roomCode }, (ack?: SocketAck) => {
      if (ack && !ack.ok && ack.message) {
        setDrawError(ack.message)
      }
    })
  }

  return (
    <div className="w-full space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-white shadow-inner">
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
          <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-100 backdrop-blur-sm">
            <Eye className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
            Viewing {drawerUsername ?? 'drawer'}
          </div>
        )}
      </div>

      {drawError && (
        <p role="alert" className="text-xs font-medium text-rose-400">
          {drawError}
        </p>
      )}

      {canDraw ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('pencil')}
              aria-pressed={tool === 'pencil'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tool === 'pencil'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Pencil
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              aria-pressed={tool === 'eraser'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tool === 'eraser'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              Eraser
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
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
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    selected
                      ? 'scale-110 border-white ring-2 ring-indigo-500'
                      : 'border-slate-700 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              )
            })}
            <label
              className="flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-slate-700"
              title="Custom color"
            >
              <span className="sr-only">Custom color picker</span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value.toUpperCase())
                  setTool('pencil')
                }}
                className="h-9 w-9 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {BRUSH_SIZE_PRESETS.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setBrushSize(size)}
                  aria-label={`Brush size ${size}px`}
                  aria-pressed={brushSize === size}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                    brushSize === size
                      ? 'border-indigo-500 bg-indigo-500/20'
                      : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                  }`}
                >
                  <span
                    className="block rounded-full bg-white"
                    style={{
                      width: `${Math.max(4, Math.min(18, size))}px`,
                      height: `${Math.max(4, Math.min(18, size))}px`,
                    }}
                  />
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="sr-only">Brush size slider</span>
              <input
                type="range"
                min={MIN_BRUSH_SIZE}
                max={MAX_BRUSH_SIZE}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 accent-indigo-500"
              />
              <span className="w-7 font-mono text-[11px] text-slate-300">
                {brushSize}px
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleClearCanvas}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-400">
          {drawerUsername ?? 'The drawer'} is drawing. You will be able to draw
          on your turn.
        </p>
      )}
    </div>
  )
}
