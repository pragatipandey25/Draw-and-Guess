import type { Server } from 'socket.io'
import { logger } from '../utils/logger'
import { normalizeRoomCode, ROOM_CODE_REGEX } from '../utils/roomCode'

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`)

    socket.on('room:subscribe', (rawCode: unknown) => {
      const code = normalizeRoomCode(rawCode)
      if (!ROOM_CODE_REGEX.test(code)) {
        return
      }
      void socket.join(code)
    })

    socket.on('room:unsubscribe', (rawCode: unknown) => {
      const code = normalizeRoomCode(rawCode)
      if (!ROOM_CODE_REGEX.test(code)) {
        return
      }
      void socket.leave(code)
    })

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} (${reason})`)
    })
  })
}
