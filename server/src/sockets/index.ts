import crypto from 'crypto'
import type { Server, Socket } from 'socket.io'
import { RoomModel } from '../models/room.model'
import {
  clearSocketChatRateLimit,
  getChatHistory,
} from '../services/chat.service'
import { clearSocketRateLimit } from '../services/drawing.service'
import { clearSocketGuessRateLimit } from '../services/guess.service'
import {
  emitGameStateToRoom,
  handlePlayerConnected,
  handlePlayerDisconnected,
  selectWordForTurn,
  syncGameStateForSocket,
} from '../services/game.service'
import { startRoom } from '../services/room.service'
import {
  getSocketIdentity,
  registerSocketPlayer,
  registerSocketSpectator,
  unregisterSocketPlayer,
} from '../services/socketRegistry.service'
import type { GameErrorPayload, SocketAck } from '../types/game.types'
import { AppError } from '../utils/appError'
import { logger } from '../utils/logger'
import { normalizeRoomCode, ROOM_CODE_REGEX } from '../utils/roomCode'
import { validateAvatar, validateUsername } from '../utils/validation'
import { registerChatHandlers } from './chat.handlers'
import { registerDrawingHandlers } from './drawing.handlers'
import { registerGuessHandlers } from './guess.handlers'

function toErrorPayload(error: unknown): GameErrorPayload {
  if (error instanceof AppError) {
    return {
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
    }
  }
  const message = error instanceof Error ? error.message : 'Unexpected error'
  return { message, code: 'INTERNAL_ERROR' }
}

function sendError<T = undefined>(
  socket: Socket,
  error: unknown,
  ack?: (response: SocketAck<T>) => void,
): void {
  const payload = toErrorPayload(error)
  socket.emit('game:error', payload)
  if (typeof ack === 'function') {
    ack({
      ok: false,
      message: payload.message,
      code: payload.code,
    })
  }
}

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`)
    registerDrawingHandlers(io, socket)
    registerChatHandlers(io, socket)
    registerGuessHandlers(io, socket)

    socket.on(
      'room:subscribe',
      async (
        payload: unknown,
        ack?: (
          response: SocketAck<{
            roomCode: string
            bound: boolean
            role?: 'player' | 'spectator'
            spectatorId?: string
          }>,
        ) => void,
      ) => {
        try {
          let rawCode: unknown
          let rawPlayerId: unknown
          let isSpectatorRequest = false
          let rawUsername: unknown
          let rawAvatar: unknown

          if (typeof payload === 'string') {
            rawCode = payload
          } else if (typeof payload === 'object' && payload !== null) {
            const obj = payload as Record<string, unknown>
            rawCode = obj.code ?? obj.roomCode
            rawPlayerId = obj.playerId
            isSpectatorRequest = obj.spectator === true
            rawUsername = obj.username
            rawAvatar = obj.avatar
          }

          const code = normalizeRoomCode(rawCode)
          if (!ROOM_CODE_REGEX.test(code)) {
            throw new AppError(
              400,
              'Room code must be 6 alphanumeric characters',
              'INVALID_ROOM_CODE',
            )
          }

          let verifiedPlayerId: string | undefined
          let role: 'player' | 'spectator' | undefined
          let spectatorId: string | undefined

          if (typeof rawPlayerId === 'string' && rawPlayerId.trim().length > 0) {
            const candidatePlayerId = rawPlayerId.trim()
            const room = await RoomModel.findOne(
              { code, 'players.playerId': candidatePlayerId },
              { 'players.$': 1 },
            ).lean()

            const matchedPlayer = room?.players?.[0]
            if (!matchedPlayer) {
              throw new AppError(
                403,
                'You are not a verified member of this room',
                'NOT_IN_ROOM',
              )
            }

            verifiedPlayerId = matchedPlayer.playerId
            role = 'player'
            await socket.join(code)
            registerSocketPlayer(
              socket.id,
              code,
              verifiedPlayerId,
              matchedPlayer.username,
            )
            handlePlayerConnected(code, verifiedPlayerId)
            syncGameStateForSocket(code, socket.id, verifiedPlayerId, true)
            io.to(socket.id).emit('chat:history', {
              roomCode: code,
              messages: getChatHistory(code),
            })
          } else if (isSpectatorRequest) {
            const roomExists = await RoomModel.exists({ code })
            if (!roomExists) {
              throw new AppError(404, 'Room not found', 'ROOM_NOT_FOUND')
            }

            const username = validateUsername(rawUsername)
            const avatar = validateAvatar(rawAvatar)
            const existingIdentity = getSocketIdentity(socket.id)
            spectatorId =
              existingIdentity &&
              existingIdentity.role === 'spectator' &&
              existingIdentity.roomCode === code
                ? existingIdentity.playerId
                : `spec-${crypto.randomUUID()}`

            role = 'spectator'
            await socket.join(code)
            await socket.join(`lobby:${code}`)
            registerSocketSpectator(socket.id, code, spectatorId, username, avatar)
            // Never pass playerId for spectators so word:options / private word can NEVER be sent.
            syncGameStateForSocket(code, socket.id, undefined, true)
            emitGameStateToRoom(code)
            io.to(socket.id).emit('chat:history', {
              roomCode: code,
              messages: getChatHistory(code),
            })
          } else {
            // Unauthenticated preview (e.g. unjoined lobby link): only receive lobby room:updated.
            await socket.join(`lobby:${code}`)
          }

          if (typeof ack === 'function') {
            ack({
              ok: true,
              data: {
                roomCode: code,
                bound: Boolean(verifiedPlayerId || spectatorId),
                ...(role ? { role } : {}),
                ...(spectatorId ? { spectatorId } : {}),
              },
            })
          }
        } catch (error) {
          sendError(socket, error, ack)
        }
      },
    )

    socket.on('room:unsubscribe', (rawCode: unknown) => {
      const code = normalizeRoomCode(rawCode)
      if (!ROOM_CODE_REGEX.test(code)) {
        return
      }
      void socket.leave(code)
      void socket.leave(`lobby:${code}`)
      const identity = getSocketIdentity(socket.id)
      if (identity && identity.roomCode === code) {
        unregisterSocketPlayer(socket.id)
        if (identity.role === 'player') {
          handlePlayerDisconnected(identity.roomCode, identity.playerId)
        } else {
          emitGameStateToRoom(identity.roomCode)
        }
      }
    })

    socket.on('game:sync', (payload: unknown) => {
      const identity = getSocketIdentity(socket.id)
      if (!identity) {
        return
      }

      let code = identity.roomCode
      if (typeof payload === 'object' && payload !== null) {
        const obj = payload as Record<string, unknown>
        const candidate = normalizeRoomCode(obj.roomCode ?? obj.code)
        if (ROOM_CODE_REGEX.test(candidate)) {
          code = candidate
        }
      } else if (typeof payload === 'string') {
        const candidate = normalizeRoomCode(payload)
        if (ROOM_CODE_REGEX.test(candidate)) {
          code = candidate
        }
      }

      if (code !== identity.roomCode) {
        return
      }

      if (identity.role === 'spectator') {
        syncGameStateForSocket(code, socket.id, undefined, true)
      } else {
        syncGameStateForSocket(code, socket.id, identity.playerId, true)
      }
    })

    socket.on(
      'game:start',
      async (payload: unknown, ack?: (response: SocketAck) => void) => {
        try {
          const identity = getSocketIdentity(socket.id)
          if (!identity) {
            throw new AppError(
              401,
              'You must join the room before starting the game',
              'UNAUTHENTICATED_SOCKET',
            )
          }

          if (identity.role === 'spectator') {
            throw new AppError(
              403,
              'Spectators cannot start the game',
              'SPECTATOR_NOT_ALLOWED',
            )
          }

          if (typeof payload === 'object' && payload !== null) {
            const obj = payload as Record<string, unknown>
            const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
            if (requestedCode && requestedCode !== identity.roomCode) {
              throw new AppError(
                403,
                'Cannot start a different room from this socket',
                'ROOM_MISMATCH',
              )
            }
          }

          await startRoom(identity.roomCode, identity.playerId)

          if (typeof ack === 'function') {
            ack({ ok: true })
          }
        } catch (error) {
          sendError(socket, error, ack)
        }
      },
    )

    socket.on(
      'word:select',
      (payload: unknown, ack?: (response: SocketAck) => void) => {
        try {
          const identity = getSocketIdentity(socket.id)
          if (!identity) {
            throw new AppError(
              401,
              'You must be connected as a room player to select a word',
              'UNAUTHENTICATED_SOCKET',
            )
          }

          if (identity.role === 'spectator') {
            throw new AppError(
              403,
              'Spectators cannot select words',
              'SPECTATOR_NOT_ALLOWED',
            )
          }

          if (typeof payload !== 'object' || payload === null) {
            throw new AppError(
              400,
              'Invalid word selection payload',
              'INVALID_PAYLOAD',
            )
          }

          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot select a word for a different room',
              'ROOM_MISMATCH',
            )
          }

          selectWordForTurn(identity.roomCode, identity.playerId, obj.word)

          if (typeof ack === 'function') {
            ack({ ok: true })
          }
        } catch (error) {
          sendError(socket, error, ack)
        }
      },
    )

    socket.on('disconnect', (reason) => {
      clearSocketRateLimit(socket.id)
      clearSocketChatRateLimit(socket.id)
      clearSocketGuessRateLimit(socket.id)
      const identity = unregisterSocketPlayer(socket.id)
      if (identity) {
        if (identity.role === 'player') {
          handlePlayerDisconnected(identity.roomCode, identity.playerId)
        } else {
          emitGameStateToRoom(identity.roomCode)
        }
      }
      logger.info(`Socket disconnected: ${socket.id} (${reason})`)
    })
  })
}
