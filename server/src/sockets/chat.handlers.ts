import type { Server, Socket } from 'socket.io'
import {
  addChatMessage,
  checkChatRateLimit,
  getChatHistory,
  sanitizeChatMessage,
} from '../services/chat.service'
import { getSocketIdentity } from '../services/socketRegistry.service'
import type {
  ChatErrorPayload,
  ChatHistoryPayload,
  ChatMessage,
} from '../types/chat.types'
import type { SocketAck } from '../types/game.types'
import { AppError } from '../utils/appError'
import { normalizeRoomCode } from '../utils/roomCode'

function rejectChatAction<T = undefined>(
  socket: Socket,
  error: unknown,
  ack?: (response: SocketAck<T>) => void,
): void {
  const payload: ChatErrorPayload =
    error instanceof AppError
      ? {
          message: error.message,
          ...(error.code ? { code: error.code } : {}),
        }
      : {
          message: error instanceof Error ? error.message : 'Unexpected error',
          code: 'INTERNAL_ERROR',
        }

  socket.emit('chat:error', payload)

  if (typeof ack === 'function') {
    ack({
      ok: false,
      message: payload.message,
      code: payload.code,
    })
  }
}

export function registerChatHandlers(io: Server, socket: Socket): void {
  socket.on(
    'chat:send',
    (
      payload: unknown,
      ack?: (response: SocketAck<ChatMessage>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room before sending messages',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (typeof payload !== 'object' || payload === null) {
          throw new AppError(
            400,
            'Invalid chat message payload',
            'INVALID_CHAT_PAYLOAD',
          )
        }

        const obj = payload as Record<string, unknown>
        const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
        if (requestedCode && requestedCode !== identity.roomCode) {
          throw new AppError(
            403,
            'Cannot send messages to a different room',
            'ROOM_MISMATCH',
          )
        }

        const sanitizedMessage = sanitizeChatMessage(obj.message)

        if (!checkChatRateLimit(socket.id)) {
          throw new AppError(
            429,
            'You are sending messages too quickly. Please wait a moment.',
            'RATE_LIMITED',
          )
        }

        // Always use verified identity from socket registry — never trust client username/playerId.
        const chatMessage = addChatMessage(
          identity.roomCode,
          identity.playerId,
          identity.username,
          sanitizedMessage,
          identity.role === 'spectator',
        )

        io.to(identity.roomCode).emit('chat:message', chatMessage)

        if (typeof ack === 'function') {
          ack({ ok: true, data: chatMessage })
        }
      } catch (error) {
        rejectChatAction(socket, error, ack)
      }
    },
  )

  socket.on(
    'chat:sync',
    (
      payload: unknown,
      ack?: (response: SocketAck<{ count: number }>) => void,
    ) => {
      try {
        const identity = getSocketIdentity(socket.id)
        if (!identity) {
          throw new AppError(
            401,
            'You must join the room to synchronize chat',
            'UNAUTHENTICATED_SOCKET',
          )
        }

        if (typeof payload === 'object' && payload !== null) {
          const obj = payload as Record<string, unknown>
          const requestedCode = normalizeRoomCode(obj.roomCode ?? obj.code)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize chat for a different room',
              'ROOM_MISMATCH',
            )
          }
        } else if (typeof payload === 'string') {
          const requestedCode = normalizeRoomCode(payload)
          if (requestedCode && requestedCode !== identity.roomCode) {
            throw new AppError(
              403,
              'Cannot synchronize chat for a different room',
              'ROOM_MISMATCH',
            )
          }
        }

        const messages = getChatHistory(identity.roomCode)
        const historyPayload: ChatHistoryPayload = {
          roomCode: identity.roomCode,
          messages,
        }
        io.to(socket.id).emit('chat:history', historyPayload)

        if (typeof ack === 'function') {
          ack({ ok: true, data: { count: messages.length } })
        }
      } catch (error) {
        rejectChatAction(socket, error, ack)
      }
    },
  )
}
