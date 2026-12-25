import type { Server, Socket } from 'socket.io'
import {
  emitGameStateToRoom,
  endCurrentTurn,
  getGuessSyncPayload,
  submitGuess,
} from '../services/game.service'
import {
  checkGuessRateLimit,
  sanitizeGuessDisplay,
} from '../services/guess.service'
import { getSocketIdentity } from '../services/socketRegistry.service'
import type { SocketAck } from '../types/game.types'
import type {
  GuessErrorPayload,
  GuessSubmitResult,
} from '../types/guess.types'
import { AppError } from '../utils/appError'
import { normalizeRoomCode } from '../utils/roomCode'

function rejectGuessAction<T = undefined>(
  socket: Socket,
  error: unknown,
  ack?: (response: SocketAck<T>) => void,
): void {
  const payload: GuessErrorPayload =
    error instanceof AppError
      ? {
          message: error.message,
          ...(error.code ? { code: error.code } : {}),
        }
      : {
          message: error instanceof Error ? error.message : 'Unexpected error',
          code: 'INTERNAL_ERROR',
        }

  socket.emit('guess:error', payload)

  if (typeof ack === 'function') {
    ack({
      ok: false,
      message: payload.message,
      code: payload.code,
    })
  }
}

export function registerGuessHandlers(io: Server, socket: Socket): void {
  socket.on(
    'guess:submit',
    (
      payload: unknown,
      ack?: (response: SocketAck<GuessSubmitResult>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room before submitting guesses',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (identity.role === 'spectator') {
          throw new AppError(
            403,
            'Spectators cannot submit guesses',
            'SPECTATOR_NOT_ALLOWED',
          )
        }

        if (typeof payload !== 'object' || payload === null) {
          throw new AppError(
            400,
            'Invalid guess payload',
            'INVALID_GUESS_PAYLOAD',
          )
        }

        const obj = payload as Record<string, unknown>
        const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
        if (requestedCode && requestedCode !== identity.roomCode) {
          throw new AppError(
            403,
            'Cannot submit a guess for a different room',
            'ROOM_MISMATCH',
          )
        }

        // Validate and sanitize strictly from obj.guess; ignore any client correctness/identity fields.
        const sanitizedGuess = sanitizeGuessDisplay(obj.guess)

        if (!checkGuessRateLimit(socket.id)) {
          throw new AppError(
            429,
            'You are guessing too quickly. Please wait a moment.',
            'RATE_LIMITED',
          )
        }

        const result = submitGuess(
          identity.roomCode,
          identity.playerId,
          identity.username,
          sanitizedGuess,
        )

        if (result.outcome === 'incorrect') {
          io.to(identity.roomCode).emit('guess:message', result.entry)
          if (typeof ack === 'function') {
            ack({ ok: true, data: result })
          }
          return
        }

        io.to(identity.roomCode).emit('guess:correct', result.entry)
        io.to(identity.roomCode).emit('score:updated', result.scoreUpdate)
        emitGameStateToRoom(identity.roomCode)

        if (typeof ack === 'function') {
          ack({ ok: true, data: result })
        }

        if (result.allGuessed) {
          endCurrentTurn(identity.roomCode, 'all_guessed')
        }
      } catch (error) {
        rejectGuessAction(socket, error, ack)
      }
    },
  )

  socket.on(
    'guess:sync',
    (
      payload: unknown,
      ack?: (response: SocketAck<{ count: number; correctCount: number }>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room to synchronize guesses',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize guesses for a different room',
              'ROOM_MISMATCH',
            )
          }
        } else if (typeof payload === 'string') {
          const requestedCode = normalizeRoomCode(payload)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize guesses for a different room',
              'ROOM_MISMATCH',
            )
          }
        }

        const history = getGuessSyncPayload(identity.roomCode)
        if (!history) {
          io.to(socket.id).emit('guess:history', {
            roomCode: identity.roomCode,
            round: 0,
            turnNumber: 0,
            entries: [],
            correctPlayerIds: [],
            correctCount: 0,
            totalEligible: 0,
          })
          if (typeof ack === 'function') {
            ack({ ok: true, data: { count: 0, correctCount: 0 } })
          }
          return
        }

        io.to(socket.id).emit('guess:history', history)
        if (typeof ack === 'function') {
          ack({
            ok: true,
            data: {
              count: history.entries.length,
              correctCount: history.correctCount,
            },
          })
        }
      } catch (error) {
        rejectGuessAction(socket, error, ack)
      }
    },
  )
}
