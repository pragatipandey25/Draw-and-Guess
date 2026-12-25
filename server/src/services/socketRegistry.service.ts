import type { AvatarConfig } from '../models/room.model'

export type SocketRole = 'player' | 'spectator'

export interface SocketIdentity {
  roomCode: string
  playerId: string
  username: string
  role: SocketRole
  avatar?: AvatarConfig
}

const socketToIdentity = new Map<string, SocketIdentity>()
const roomPlayerSockets = new Map<string, Map<string, Set<string>>>()
const roomSpectatorSockets = new Map<string, Set<string>>()

export function registerSocketPlayer(
  socketId: string,
  roomCode: string,
  playerId: string,
  username: string,
): void {
  const existing = socketToIdentity.get(socketId)
  if (
    existing &&
    (existing.roomCode !== roomCode ||
      existing.playerId !== playerId ||
      existing.role !== 'player')
  ) {
    unregisterSocketPlayer(socketId)
  }

  socketToIdentity.set(socketId, {
    roomCode,
    playerId,
    username,
    role: 'player',
  })

  let playersInRoom = roomPlayerSockets.get(roomCode)
  if (!playersInRoom) {
    playersInRoom = new Map()
    roomPlayerSockets.set(roomCode, playersInRoom)
  }

  let socketsForPlayer = playersInRoom.get(playerId)
  if (!socketsForPlayer) {
    socketsForPlayer = new Set()
    playersInRoom.set(playerId, socketsForPlayer)
  }

  socketsForPlayer.add(socketId)
}

export function registerSocketSpectator(
  socketId: string,
  roomCode: string,
  spectatorId: string,
  username: string,
  avatar?: AvatarConfig,
): void {
  const existing = socketToIdentity.get(socketId)
  if (existing) {
    unregisterSocketPlayer(socketId)
  }

  socketToIdentity.set(socketId, {
    roomCode,
    playerId: spectatorId,
    username,
    role: 'spectator',
    ...(avatar ? { avatar } : {}),
  })

  let spectatorsInRoom = roomSpectatorSockets.get(roomCode)
  if (!spectatorsInRoom) {
    spectatorsInRoom = new Set()
    roomSpectatorSockets.set(roomCode, spectatorsInRoom)
  }
  spectatorsInRoom.add(socketId)
}

export function unregisterSocketPlayer(socketId: string): SocketIdentity | null {
  const identity = socketToIdentity.get(socketId)
  if (!identity) {
    return null
  }

  socketToIdentity.delete(socketId)

  if (identity.role === 'spectator') {
    const spectatorsInRoom = roomSpectatorSockets.get(identity.roomCode)
    if (spectatorsInRoom) {
      spectatorsInRoom.delete(socketId)
      if (spectatorsInRoom.size === 0) {
        roomSpectatorSockets.delete(identity.roomCode)
      }
    }
    return identity
  }

  const playersInRoom = roomPlayerSockets.get(identity.roomCode)
  if (playersInRoom) {
    const socketsForPlayer = playersInRoom.get(identity.playerId)
    if (socketsForPlayer) {
      socketsForPlayer.delete(socketId)
      if (socketsForPlayer.size === 0) {
        playersInRoom.delete(identity.playerId)
      }
    }
    if (playersInRoom.size === 0) {
      roomPlayerSockets.delete(identity.roomCode)
    }
  }

  return identity
}

export function getSocketIdentity(socketId: string): SocketIdentity | null {
  return socketToIdentity.get(socketId) ?? null
}

export function getPlayerSocketIds(
  roomCode: string,
  playerId: string,
): string[] {
  const sockets = roomPlayerSockets.get(roomCode)?.get(playerId)
  return sockets ? Array.from(sockets) : []
}

export function isPlayerSocketConnected(
  roomCode: string,
  playerId: string,
): boolean {
  const sockets = roomPlayerSockets.get(roomCode)?.get(playerId)
  return Boolean(sockets && sockets.size > 0)
}

export function getRoomSpectatorCount(roomCode: string): number {
  return roomSpectatorSockets.get(roomCode.toUpperCase())?.size ?? 0
}

export function clearSocketRegistry(): void {
  socketToIdentity.clear()
  roomPlayerSockets.clear()
  roomSpectatorSockets.clear()
}
