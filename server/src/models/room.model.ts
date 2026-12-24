import mongoose, { Schema, type HydratedDocument } from 'mongoose'
import { ROOM_CODE_LENGTH, ROOM_CODE_REGEX } from '../utils/roomCode'
import {
  ROOM_LIMITS,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '../utils/validation'

export type RoomStatus = 'waiting' | 'started' | 'finished'

export interface RoomPlayer {
  playerId: string
  username: string
  isReady: boolean
  score: number
  joinedAt: Date
}

export interface RoomSettings {
  isPrivate: boolean
  maxPlayers: number
  rounds: number
  drawTime: number
  wordCount: number
  progressiveHints: boolean
}

export interface IRoom {
  code: string
  hostPlayerId: string
  players: RoomPlayer[]
  settings: RoomSettings
  status: RoomStatus
  createdAt: Date
  updatedAt: Date
}

export type RoomDocument = HydratedDocument<IRoom>

const roomPlayerSchema = new Schema<RoomPlayer>(
  {
    playerId: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: USERNAME_MIN_LENGTH,
      maxlength: USERNAME_MAX_LENGTH,
    },
    isReady: {
      type: Boolean,
      required: true,
      default: false,
    },
    score: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Score must be a whole number',
      },
    },
    joinedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
)

const roomSettingsSchema = new Schema<RoomSettings>(
  {
    isPrivate: {
      type: Boolean,
      required: true,
      default: false,
    },
    maxPlayers: {
      type: Number,
      required: true,
      default: ROOM_LIMITS.maxPlayers.default,
      min: ROOM_LIMITS.maxPlayers.min,
      max: ROOM_LIMITS.maxPlayers.max,
      validate: {
        validator: Number.isInteger,
        message: 'Max players must be a whole number',
      },
    },
    rounds: {
      type: Number,
      required: true,
      default: ROOM_LIMITS.rounds.default,
      min: ROOM_LIMITS.rounds.min,
      max: ROOM_LIMITS.rounds.max,
      validate: {
        validator: Number.isInteger,
        message: 'Rounds must be a whole number',
      },
    },
    drawTime: {
      type: Number,
      required: true,
      default: ROOM_LIMITS.drawTime.default,
      min: ROOM_LIMITS.drawTime.min,
      max: ROOM_LIMITS.drawTime.max,
      validate: {
        validator: Number.isInteger,
        message: 'Draw time must be a whole number',
      },
    },
    wordCount: {
      type: Number,
      required: true,
      default: ROOM_LIMITS.wordCount.default,
      min: ROOM_LIMITS.wordCount.min,
      max: ROOM_LIMITS.wordCount.max,
      validate: {
        validator: Number.isInteger,
        message: 'Word count must be a whole number',
      },
    },
    progressiveHints: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { _id: false },
)

const roomSchema = new Schema<IRoom>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: ROOM_CODE_LENGTH,
      maxlength: ROOM_CODE_LENGTH,
      match: [ROOM_CODE_REGEX, 'Room code must be 6 alphanumeric characters'],
    },
    hostPlayerId: {
      type: String,
      required: true,
      trim: true,
    },
    players: {
      type: [roomPlayerSchema],
      required: true,
      default: [],
    },
    settings: {
      type: roomSettingsSchema,
      required: true,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ['waiting', 'started', 'finished'],
      required: true,
      default: 'waiting',
    },
  },
  {
    timestamps: true,
  },
)

export const RoomModel = mongoose.model<IRoom>('Room', roomSchema)
