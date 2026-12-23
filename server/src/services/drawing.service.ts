import type { DrawStroke } from '../types/drawing.types'
import { DRAW_LIMITS, validateDrawStroke } from '../utils/drawingValidation'

const roomCanvases = new Map<string, DrawStroke[]>()

interface RateLimitBucket {
  count: number
  windowStart: number
}

const STROKE_RATE_LIMIT = {
  maxEvents: 120,
  windowMs: 1000,
} as const

const CLEAR_RATE_LIMIT = {
  maxEvents: 5,
  windowMs: 2000,
} as const

const strokeRateLimits = new Map<string, RateLimitBucket>()
const clearRateLimits = new Map<string, RateLimitBucket>()

function checkRateLimit(
  buckets: Map<string, RateLimitBucket>,
  socketId: string,
  maxEvents: number,
  windowMs: number,
): boolean {
  const now = Date.now()
  const existing = buckets.get(socketId)

  if (!existing || now - existing.windowStart >= windowMs) {
    buckets.set(socketId, { count: 1, windowStart: now })
    return true
  }

  if (existing.count >= maxEvents) {
    return false
  }

  existing.count += 1
  return true
}

export function checkStrokeRateLimit(socketId: string): boolean {
  return checkRateLimit(
    strokeRateLimits,
    socketId,
    STROKE_RATE_LIMIT.maxEvents,
    STROKE_RATE_LIMIT.windowMs,
  )
}

export function checkClearRateLimit(socketId: string): boolean {
  return checkRateLimit(
    clearRateLimits,
    socketId,
    CLEAR_RATE_LIMIT.maxEvents,
    CLEAR_RATE_LIMIT.windowMs,
  )
}

export function clearSocketRateLimit(socketId: string): void {
  strokeRateLimits.delete(socketId)
  clearRateLimits.delete(socketId)
}

export function clearAllRateLimits(): void {
  strokeRateLimits.clear()
  clearRateLimits.clear()
}

export function recordStroke(
  rawRoomCode: string,
  rawStroke: unknown,
): DrawStroke {
  const roomCode = rawRoomCode.toUpperCase()
  const stroke = validateDrawStroke(rawStroke)

  let strokes = roomCanvases.get(roomCode)
  if (!strokes) {
    strokes = []
    roomCanvases.set(roomCode, strokes)
  }

  if (strokes.length >= DRAW_LIMITS.maxStrokesPerRoom) {
    strokes.shift()
  }

  strokes.push(stroke)
  return stroke
}

export function clearCanvas(rawRoomCode: string): void {
  roomCanvases.set(rawRoomCode.toUpperCase(), [])
}

export function deleteCanvas(rawRoomCode: string): void {
  roomCanvases.delete(rawRoomCode.toUpperCase())
}

export function getCanvasState(rawRoomCode: string): DrawStroke[] {
  const strokes = roomCanvases.get(rawRoomCode.toUpperCase())
  if (!strokes) {
    return []
  }

  return strokes.map((stroke) => ({
    ...stroke,
    from: { ...stroke.from },
    to: { ...stroke.to },
  }))
}

export function clearAllCanvases(): void {
  roomCanvases.clear()
}
