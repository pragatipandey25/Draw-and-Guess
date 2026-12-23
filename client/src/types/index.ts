export type DatabaseStatus =
  | 'disconnected'
  | 'connected'
  | 'connecting'
  | 'disconnecting'

export interface HealthResponse {
  status: 'ok'
  timestamp: string
  database: DatabaseStatus
}

export type RoomStatus = 'waiting' | 'started' | 'finished'

export interface RoomPlayer {
  playerId: string
  username: string
  isReady: boolean
  joinedAt: string
}

export interface RoomSettings {
  isPrivate: boolean
  maxPlayers: number
  rounds: number
  drawTime: number
  wordCount: number
}

export interface Room {
  code: string
  hostPlayerId: string
  players: RoomPlayer[]
  settings: RoomSettings
  status: RoomStatus
  createdAt: string
  updatedAt: string
}

export interface CreateRoomPayload {
  username: string
  settings: RoomSettings
}

export interface JoinRoomPayload {
  code: string
  username: string
  playerId?: string
}

export interface RoomSessionResponse {
  room: Room
  player: RoomPlayer
}

export interface RoomResponse {
  room: Room
}

export interface UpdateReadyPayload {
  playerId: string
  isReady: boolean
}

export interface StoredPlayerSession {
  playerId: string
  username: string
}

export interface ApiErrorResponse {
  message: string
  code?: string
}
