import crypto from 'crypto'
import { getIO } from '../config/socket'
import { DEFAULT_LANGUAGE, isSupportedLanguage } from '../data/wordBanks'
import {
  RoomModel,
  type AvatarConfig,
  type RoomDocument,
  type RoomPlayer,
  type RoomSettings,
  type RoomStatus,
} from '../models/room.model'
import { AppError } from '../utils/appError'
import { generateRoomCode } from '../utils/roomCode'
import { awaitGamePersistence, initializeGameForRoom } from './game.service'
import {
  escapeRegex,
  validateAvatar,
  validatePlayerId,
  validateRoomCode,
  validateRoomSettings,
  validateUsername,
} from '../utils/validation'

const MAX_CODE_GENERATION_ATTEMPTS = 10

export interface SerializedRoomPlayer {
  playerId: string
  username: string
  avatar?: AvatarConfig
  isReady: boolean
  score: number
  joinedAt: string
}

export interface SerializedRoom {
  code: string
  hostPlayerId: string
  players: SerializedRoomPlayer[]
  settings: RoomSettings
  status: RoomStatus
  createdAt: string
  updatedAt: string
}

export interface RoomSessionResult {
  room: SerializedRoom
  player: SerializedRoomPlayer
}

export interface CreateRoomInput {
  username?: unknown
  settings?: unknown
  avatar?: unknown
}

export interface JoinRoomInput {
  code?: unknown
  username?: unknown
  playerId?: unknown
  avatar?: unknown
}

export interface UpdateReadyInput {
  playerId?: unknown
  isReady?: unknown
}

function serializeAvatar(avatar: AvatarConfig | undefined): AvatarConfig | undefined {
  if (!avatar) {
    return undefined
  }
  return {
    color: avatar.color,
    eyes: avatar.eyes,
    mouth: avatar.mouth,
  }
}

function serializePlayer(player: RoomPlayer): SerializedRoomPlayer {
  const avatar = serializeAvatar(player.avatar)
  return {
    playerId: player.playerId,
    username: player.username,
    ...(avatar ? { avatar } : {}),
    isReady: player.isReady,
    score: typeof player.score === 'number' ? player.score : 0,
    joinedAt:
      player.joinedAt instanceof Date
        ? player.joinedAt.toISOString()
        : String(player.joinedAt),
  }
}

function serializeRoom(room: RoomDocument): SerializedRoom {
  const rawLanguage = room.settings.language
  return {
    code: room.code,
    hostPlayerId: room.hostPlayerId,
    players: room.players.map(serializePlayer),
    settings: {
      isPrivate: room.settings.isPrivate,
      maxPlayers: room.settings.maxPlayers,
      rounds: room.settings.rounds,
      drawTime: room.settings.drawTime,
      wordCount: room.settings.wordCount,
      progressiveHints: Boolean(room.settings.progressiveHints),
      language: isSupportedLanguage(rawLanguage) ? rawLanguage : DEFAULT_LANGUAGE,
    },
    status: room.status,
    createdAt: room.createdAt.toISOString(),
    updatedAt: room.updatedAt.toISOString(),
  }
}

function emitRoomUpdated(room: SerializedRoom): void {
  const io = getIO()
  if (io) {
    io.to(room.code).to(`lobby:${room.code}`).emit('room:updated', room)
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  )
}

export async function createRoom(
  input: CreateRoomInput,
): Promise<RoomSessionResult> {
  const username = validateUsername(input.username)
  const settings = validateRoomSettings(input.settings)
  const avatar = validateAvatar(input.avatar)
  const hostPlayerId = crypto.randomUUID()

  const hostPlayer: RoomPlayer = {
    playerId: hostPlayerId,
    username,
    ...(avatar ? { avatar } : {}),
    isReady: true,
    score: 0,
    joinedAt: new Date(),
  }

  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
    const code = generateRoomCode()

    try {
      const existing = await RoomModel.exists({ code })
      if (existing) {
        continue
      }

      const room = await RoomModel.create({
        code,
        hostPlayerId,
        players: [hostPlayer],
        settings,
        status: 'waiting',
      })

      const serialized = serializeRoom(room)
      return {
        room: serialized,
        player: serializePlayer(hostPlayer),
      }
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        continue
      }
      throw error
    }
  }

  throw new AppError(
    503,
    'Unable to generate a unique room code. Please try again.',
    'ROOM_CODE_GENERATION_FAILED',
  )
}

export async function joinRoom(
  input: JoinRoomInput,
): Promise<RoomSessionResult> {
  const code = validateRoomCode(input.code)
  const username = validateUsername(input.username)
  const avatar = validateAvatar(input.avatar)
  const existingPlayerId =
    typeof input.playerId === 'string' && input.playerId.trim().length > 0
      ? input.playerId.trim()
      : undefined

  const newPlayerId = existingPlayerId ?? crypto.randomUUID()
  const newPlayer: RoomPlayer = {
    playerId: newPlayerId,
    username,
    ...(avatar ? { avatar } : {}),
    isReady: false,
    score: 0,
    joinedAt: new Date(),
  }

  const usernamePattern = new RegExp(`^${escapeRegex(username)}$`, 'i')

  const filter: Record<string, unknown> = {
    code,
    status: 'waiting',
    $expr: { $lt: [{ $size: '$players' }, '$settings.maxPlayers'] },
    'players.username': { $not: { $regex: usernamePattern } },
  }

  if (existingPlayerId) {
    filter['players.playerId'] = { $ne: existingPlayerId }
  }

  const updatedRoom = await RoomModel.findOneAndUpdate(
    filter,
    { $push: { players: newPlayer } },
    { returnDocument: 'after', runValidators: true },
  )

  if (!updatedRoom) {
    const existingRoom = await RoomModel.findOne({ code })

    if (!existingRoom) {
      throw new AppError(404, 'Room not found', 'ROOM_NOT_FOUND')
    }

    if (existingRoom.status !== 'waiting') {
      throw new AppError(
        409,
        'Cannot join a room that has already started',
        'ROOM_ALREADY_STARTED',
      )
    }

    if (
      existingPlayerId &&
      existingRoom.players.some((p) => p.playerId === existingPlayerId)
    ) {
      throw new AppError(
        409,
        'You are already in this room',
        'DUPLICATE_PLAYER',
      )
    }

    if (
      existingRoom.players.some(
        (p) => p.username.toLowerCase() === username.toLowerCase(),
      )
    ) {
      throw new AppError(
        409,
        'A player with this username is already in the room',
        'DUPLICATE_USERNAME',
      )
    }

    if (existingRoom.players.length >= existingRoom.settings.maxPlayers) {
      throw new AppError(409, 'Room is full', 'ROOM_FULL')
    }

    throw new AppError(
      409,
      'Unable to join room at this time',
      'JOIN_ROOM_CONFLICT',
    )
  }

  const serialized = serializeRoom(updatedRoom)
  emitRoomUpdated(serialized)

  return {
    room: serialized,
    player: serializePlayer(newPlayer),
  }
}

export async function getRoomByCode(rawCode: unknown): Promise<SerializedRoom> {
  const code = validateRoomCode(rawCode)
  await awaitGamePersistence(code)
  const room = await RoomModel.findOne({ code })

  if (!room) {
    throw new AppError(404, 'Room not found', 'ROOM_NOT_FOUND')
  }

  return serializeRoom(room)
}

export async function startRoom(
  rawCode: unknown,
  rawPlayerId: unknown,
): Promise<SerializedRoom> {
  const code = validateRoomCode(rawCode)
  const playerId = validatePlayerId(rawPlayerId)

  const room = await RoomModel.findOne({ code })
  if (!room) {
    throw new AppError(404, 'Room not found', 'ROOM_NOT_FOUND')
  }

  if (room.hostPlayerId !== playerId) {
    throw new AppError(
      403,
      'Only the host can start the game',
      'HOST_ONLY_ACTION',
    )
  }

  if (room.status !== 'waiting') {
    throw new AppError(
      409,
      'Game has already started',
      'ROOM_ALREADY_STARTED',
    )
  }

  if (room.players.length < 2) {
    throw new AppError(
      400,
      'At least 2 players are required to start the game',
      'NOT_ENOUGH_PLAYERS',
    )
  }

  const startedRoom = await RoomModel.findOneAndUpdate(
    { code, hostPlayerId: playerId, status: 'waiting' },
    { $set: { status: 'started' } },
    { returnDocument: 'after', runValidators: true },
  )

  if (!startedRoom) {
    throw new AppError(
      409,
      'Game has already started',
      'ROOM_ALREADY_STARTED',
    )
  }

  const serialized = serializeRoom(startedRoom)
  emitRoomUpdated(serialized)
  initializeGameForRoom(serialized)
  return serialized
}

export async function updatePlayerReady(
  rawCode: unknown,
  input: UpdateReadyInput,
): Promise<SerializedRoom> {
  const code = validateRoomCode(rawCode)
  const playerId = validatePlayerId(input.playerId)

  if (typeof input.isReady !== 'boolean') {
    throw new AppError(
      400,
      'isReady must be a boolean',
      'INVALID_READY_STATE',
    )
  }

  const updatedRoom = await RoomModel.findOneAndUpdate(
    { code, status: 'waiting', 'players.playerId': playerId },
    { $set: { 'players.$.isReady': input.isReady } },
    { returnDocument: 'after', runValidators: true },
  )

  if (!updatedRoom) {
    const existingRoom = await RoomModel.findOne({ code })
    if (!existingRoom) {
      throw new AppError(404, 'Room not found', 'ROOM_NOT_FOUND')
    }
    if (existingRoom.status !== 'waiting') {
      throw new AppError(
        409,
        'Cannot change ready status after the game has started',
        'ROOM_ALREADY_STARTED',
      )
    }
    throw new AppError(404, 'Player not found in this room', 'PLAYER_NOT_FOUND')
  }

  const serialized = serializeRoom(updatedRoom)
  emitRoomUpdated(serialized)
  return serialized
}
