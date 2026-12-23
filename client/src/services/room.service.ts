import { api } from './api.ts'
import type {
  CreateRoomPayload,
  GameState,
  GameStateResponse,
  JoinRoomPayload,
  Room,
  RoomResponse,
  RoomSessionResponse,
  UpdateReadyPayload,
} from '../types/index.ts'

export async function createRoom(
  payload: CreateRoomPayload,
): Promise<RoomSessionResponse> {
  const { data } = await api.post<RoomSessionResponse>('/rooms', payload)
  return data
}

export async function joinRoom(
  payload: JoinRoomPayload,
): Promise<RoomSessionResponse> {
  const { data } = await api.post<RoomSessionResponse>('/rooms/join', payload)
  return data
}

export async function getRoomByCode(code: string): Promise<Room> {
  const { data } = await api.get<RoomResponse>(
    `/rooms/${encodeURIComponent(code.trim().toUpperCase())}`,
  )
  return data.room
}

export async function startRoom(
  code: string,
  playerId: string,
): Promise<Room> {
  const { data } = await api.post<RoomResponse>(
    `/rooms/${encodeURIComponent(code.trim().toUpperCase())}/start`,
    { playerId },
  )
  return data.room
}

export async function updatePlayerReady(
  code: string,
  payload: UpdateReadyPayload,
): Promise<Room> {
  const { data } = await api.patch<RoomResponse>(
    `/rooms/${encodeURIComponent(code.trim().toUpperCase())}/ready`,
    payload,
  )
  return data.room
}

export async function getGameState(code: string): Promise<GameState | null> {
  const { data } = await api.get<GameStateResponse>(
    `/rooms/${encodeURIComponent(code.trim().toUpperCase())}/game`,
  )
  return data.game
}
