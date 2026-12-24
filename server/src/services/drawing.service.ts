import type { DrawStroke } from '../types/drawing.types'
import { DRAW_LIMITS, validateDrawStroke } from '../utils/drawingValidation'

interface InternalStrokeEntry {
  stroke: DrawStroke
  groupKey: string
}

type UndoAction =
  | { type: 'stroke'; groupKey: string }
  | { type: 'clear'; snapshot: InternalStrokeEntry[] }

interface RoomCanvasState {
  entries: InternalStrokeEntry[]
  undoStack: UndoAction[]
}

const MAX_UNDO_CLEAR_SNAPSHOTS = 10

const roomCanvases = new Map<string, RoomCanvasState>()
let nextLegacySegmentId = 0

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

const UNDO_RATE_LIMIT = {
  maxEvents: 15,
  windowMs: 2000,
} as const

const strokeRateLimits = new Map<string, RateLimitBucket>()
const clearRateLimits = new Map<string, RateLimitBucket>()
const undoRateLimits = new Map<string, RateLimitBucket>()

function cloneStroke(stroke: DrawStroke): DrawStroke {
  return {
    ...stroke,
    from: { ...stroke.from },
    to: { ...stroke.to },
  }
}

function cloneEntry(entry: InternalStrokeEntry): InternalStrokeEntry {
  return {
    groupKey: entry.groupKey,
    stroke: cloneStroke(entry.stroke),
  }
}

function getOrCreateCanvas(roomCode: string): RoomCanvasState {
  const key = roomCode.toUpperCase()
  let state = roomCanvases.get(key)
  if (!state) {
    state = { entries: [], undoStack: [] }
    roomCanvases.set(key, state)
  }
  return state
}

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

export function checkUndoRateLimit(socketId: string): boolean {
  return checkRateLimit(
    undoRateLimits,
    socketId,
    UNDO_RATE_LIMIT.maxEvents,
    UNDO_RATE_LIMIT.windowMs,
  )
}

export function clearSocketRateLimit(socketId: string): void {
  strokeRateLimits.delete(socketId)
  clearRateLimits.delete(socketId)
  undoRateLimits.delete(socketId)
}

export function clearAllRateLimits(): void {
  strokeRateLimits.clear()
  clearRateLimits.clear()
  undoRateLimits.clear()
}

function hasValidUndoAction(state: RoomCanvasState): boolean {
  for (let i = state.undoStack.length - 1; i >= 0; i -= 1) {
    const action = state.undoStack[i]
    if (action.type === 'clear') {
      return action.snapshot.length > 0
    }
    if (state.entries.some((entry) => entry.groupKey === action.groupKey)) {
      return true
    }
  }
  return false
}

function pruneEvictedStrokeAction(
  state: RoomCanvasState,
  evictedGroupKey: string,
): void {
  const stillPresent = state.entries.some(
    (entry) => entry.groupKey === evictedGroupKey,
  )
  if (stillPresent) {
    return
  }

  // Only remove orphaned stroke actions above the most recent clear snapshot;
  // actions beneath a clear snapshot refer to that snapshot's own entries.
  for (let i = state.undoStack.length - 1; i >= 0; i -= 1) {
    const action = state.undoStack[i]
    if (action.type === 'clear') {
      break
    }
    if (action.type === 'stroke' && action.groupKey === evictedGroupKey) {
      state.undoStack.splice(i, 1)
    }
  }
}

export function recordStroke(
  rawRoomCode: string,
  rawStroke: unknown,
): DrawStroke {
  const state = getOrCreateCanvas(rawRoomCode)
  const stroke = validateDrawStroke(rawStroke)
  const groupKey = stroke.strokeId
    ? `id:${stroke.strokeId}`
    : `seg:${++nextLegacySegmentId}`

  if (state.entries.length >= DRAW_LIMITS.maxStrokesPerRoom) {
    const evicted = state.entries.shift()
    if (evicted) {
      pruneEvictedStrokeAction(state, evicted.groupKey)
    }
  }

  state.entries.push({ stroke, groupKey })

  const topAction = state.undoStack[state.undoStack.length - 1]
  if (!topAction || topAction.type !== 'stroke' || topAction.groupKey !== groupKey) {
    state.undoStack.push({ type: 'stroke', groupKey })
  }

  return cloneStroke(stroke)
}

export function clearCanvas(
  rawRoomCode: string,
  recordUndo = false,
): void {
  const key = rawRoomCode.toUpperCase()
  if (!recordUndo) {
    roomCanvases.set(key, { entries: [], undoStack: [] })
    return
  }

  const state = getOrCreateCanvas(key)
  if (state.entries.length === 0) {
    return
  }

  const clearSnapshotCount = state.undoStack.filter(
    (action) => action.type === 'clear',
  ).length
  if (clearSnapshotCount >= MAX_UNDO_CLEAR_SNAPSHOTS) {
    const oldestIdx = state.undoStack.findIndex(
      (action) => action.type === 'clear',
    )
    if (oldestIdx >= 0) {
      // Remove the oldest clear snapshot AND all obsolete stroke actions preceding it,
      // while preserving all retained snapshots and subsequent strokes in exact order.
      state.undoStack.splice(0, oldestIdx + 1)
    }
  }

  state.undoStack.push({
    type: 'clear',
    snapshot: state.entries.map(cloneEntry),
  })
  state.entries = []
}

export function undoLastAction(rawRoomCode: string): {
  undone: boolean
  strokes: DrawStroke[]
  canUndo: boolean
} {
  const state = roomCanvases.get(rawRoomCode.toUpperCase())
  if (!state) {
    return { undone: false, strokes: [], canUndo: false }
  }

  let undone = false
  while (state.undoStack.length > 0 && !undone) {
    const action = state.undoStack.pop()!
    if (action.type === 'clear') {
      if (action.snapshot.length > 0) {
        state.entries = action.snapshot.map(cloneEntry)
        undone = true
      }
    } else {
      const before = state.entries.length
      state.entries = state.entries.filter(
        (entry) => entry.groupKey !== action.groupKey,
      )
      if (state.entries.length !== before) {
        undone = true
      }
    }
  }

  return {
    undone,
    strokes: state.entries.map((entry) => cloneStroke(entry.stroke)),
    canUndo: hasValidUndoAction(state),
  }
}

export function canUndoCanvas(rawRoomCode: string): boolean {
  const state = roomCanvases.get(rawRoomCode.toUpperCase())
  return Boolean(state && hasValidUndoAction(state))
}

export function deleteCanvas(rawRoomCode: string): void {
  roomCanvases.delete(rawRoomCode.toUpperCase())
}

export function getCanvasState(rawRoomCode: string): DrawStroke[] {
  const state = roomCanvases.get(rawRoomCode.toUpperCase())
  if (!state) {
    return []
  }

  return state.entries.map((entry) => cloneStroke(entry.stroke))
}

export function clearAllCanvases(): void {
  roomCanvases.clear()
}
