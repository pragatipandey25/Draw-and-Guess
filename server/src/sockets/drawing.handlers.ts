import type { Server, Socket } from 'socket.io'
import {
  canUndoCanvas,
  checkClearRateLimit,
  checkStrokeRateLimit,
  checkUndoRateLimit,
  clearCanvas,
  getCanvasState,
  recordStroke,
  undoLastAction,
} from '../services/drawing.service'
import { assertCanDraw } from '../services/game.service'
import { getSocketIdentity } from '../services/socketRegistry.service'
import type {
  DrawClearedPayload,
  DrawStatePayload,
  DrawStrokePayload,
} from '../types/drawing.types'
import type { SocketAck } from '../types/game.types'
import { AppError } from '../utils/appError'
import { normalizeRoomCode } from '../utils/roomCode'

function rejectDrawAction<T = undefined>(
  socket: Socket,
  error: unknown,
  ack?: (response: SocketAck<T>) => void,
  emitErrorEvent = true,
): void {
  const payload =
    error instanceof AppError
      ? {
          message: error.message,
          ...(error.code ? { code: error.code } : {}),
        }
      : {
          message: error instanceof Error ? error.message : 'Unexpected error',
          code: 'INTERNAL_ERROR',
        }

  if (emitErrorEvent) {
    socket.emit('draw:error', payload)
  }

  if (typeof ack === 'function') {
    ack({
      ok: false,
      message: payload.message,
      code: payload.code,
    })
  }
}

export function registerDrawingHandlers(io: Server, socket: Socket): void {
  socket.on(
    'draw:stroke',
    (payload: unknown, ack?: (response: SocketAck) => void) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room before drawing',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (identity.role === 'spectator') {
          throw new AppError(
            403,
            'Spectators cannot draw on the canvas',
            'SPECTATOR_NOT_ALLOWED',
          )
        }

        if (typeof payload !== 'object' || payload === null) {
          throw new AppError(
            400,
            'Invalid drawing stroke payload',
            'INVALID_DRAW_PAYLOAD',
          )
        }

        const obj = payload as Record<string, unknown>
        const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
        if (requestedCode && requestedCode !== identity.roomCode) {
          throw new AppError(
            403,
            'Cannot draw in a different room',
            'ROOM_MISMATCH',
          )
        }

        assertCanDraw(identity.roomCode, identity.playerId)

        if (!checkStrokeRateLimit(socket.id)) {
          rejectDrawAction(
            socket,
            new AppError(429, 'Drawing rate limit exceeded', 'RATE_LIMITED'),
            ack,
            false,
          )
          return
        }

        const strokeInput = obj.stroke !== undefined ? obj.stroke : obj
        const stroke = recordStroke(identity.roomCode, strokeInput)

        const outgoing: DrawStrokePayload = {
          roomCode: identity.roomCode,
          stroke,
        }
        socket.to(identity.roomCode).emit('draw:stroke', outgoing)

        if (typeof ack === 'function') {
          ack({ ok: true })
        }
      } catch (error) {
        rejectDrawAction(socket, error, ack)
      }
    },
  )

  socket.on(
    'draw:clear',
    (payload: unknown, ack?: (response: SocketAck) => void) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room before clearing the canvas',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (identity.role === 'spectator') {
          throw new AppError(
            403,
            'Spectators cannot clear the canvas',
            'SPECTATOR_NOT_ALLOWED',
          )
        }

        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot clear the canvas of a different room',
              'ROOM_MISMATCH',
            )
          }
        }

        assertCanDraw(identity.roomCode, identity.playerId)

        if (!checkClearRateLimit(socket.id)) {
          rejectDrawAction(
            socket,
            new AppError(429, 'Clear canvas rate limit exceeded', 'RATE_LIMITED'),
            ack,
            false,
          )
          return
        }

        clearCanvas(identity.roomCode, true)

        const cleared: DrawClearedPayload = {
          roomCode: identity.roomCode,
        }
        io.to(identity.roomCode).emit('draw:cleared', cleared)

        if (typeof ack === 'function') {
          ack({ ok: true })
        }
      } catch (error) {
        rejectDrawAction(socket, error, ack)
      }
    },
  )

  socket.on(
    'draw:undo',
    (
      payload: unknown,
      ack?: (response: SocketAck<{ undone: boolean; count: number; canUndo: boolean }>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room before undoing strokes',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (identity.role === 'spectator') {
          throw new AppError(
            403,
            'Spectators cannot undo strokes',
            'SPECTATOR_NOT_ALLOWED',
          )
        }

        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot undo strokes in a different room',
              'ROOM_MISMATCH',
            )
          }
        }

        assertCanDraw(identity.roomCode, identity.playerId)

        if (!checkUndoRateLimit(socket.id)) {
          rejectDrawAction(
            socket,
            new AppError(429, 'Undo rate limit exceeded', 'RATE_LIMITED'),
            ack,
            false,
          )
          return
        }

        const result = undoLastAction(identity.roomCode)
        if (result.undone) {
          const statePayload: DrawStatePayload = {
            roomCode: identity.roomCode,
            strokes: result.strokes,
            canUndo: result.canUndo,
          }
          io.to(identity.roomCode).emit('draw:state', statePayload)
        }

        if (typeof ack === 'function') {
          ack({
            ok: true,
            data: {
              undone: result.undone,
              count: result.strokes.length,
              canUndo: result.canUndo,
            },
          })
        }
      } catch (error) {
        rejectDrawAction(socket, error, ack)
      }
    },
  )

  socket.on(
    'draw:sync',
    (
      payload: unknown,
      ack?: (response: SocketAck<{ count: number }>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room to synchronize the canvas',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize the canvas of a different room',
              'ROOM_MISMATCH',
            )
          }
        } else if (typeof payload === 'string') {
          const requestedCode = normalizeRoomCode(payload)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize the canvas of a different room',
              'ROOM_MISMATCH',
            )
          }
        }

        const strokes = getCanvasState(identity.roomCode)
        const statePayload: DrawStatePayload = {
          roomCode: identity.roomCode,
          strokes,
          canUndo: identity.role === 'player' ? canUndoCanvas(identity.roomCode) : false,
        }
        io.to(socket.id).emit('draw:state', statePayload)

        if (typeof ack === 'function') {
          ack({ ok: true, data: { count: strokes.length } })
        }
      } catch (error) {
        rejectDrawAction(socket, error, ack)
      }
    },
  )
}
