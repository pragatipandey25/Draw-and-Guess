import type { Server as HttpServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import { env } from './env'
import { registerSocketHandlers } from '../sockets'

let ioInstance: SocketIOServer | null = null

export function initSocket(httpServer: HttpServer): SocketIOServer {
  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientOrigins,
      methods: ['GET', 'POST'],
    },
  })

  registerSocketHandlers(ioInstance)

  return ioInstance
}

export function getIO(): SocketIOServer | null {
  return ioInstance
}
