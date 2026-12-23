import { io, type Socket } from 'socket.io-client'
import { env } from '../config/env.ts'

let socketInstance: Socket | null = null

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(env.socketUrl, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
    })
  }

  return socketInstance
}
