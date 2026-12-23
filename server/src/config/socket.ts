import type { Server as HttpServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import { env } from './env'
import { registerSocketHandlers } from '../sockets'

export function initSocket(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientOrigins,
      methods: ['GET', 'POST'],
    },
  })

  registerSocketHandlers(io)

  return io
}
