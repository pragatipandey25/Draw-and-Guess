import {
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from '../data/wordBanks'
import { AppError } from './appError'
import { normalizeRoomCode, ROOM_CODE_REGEX } from './roomCode'

export const USERNAME_MIN_LENGTH = 2
export const USERNAME_MAX_LENGTH = 20
export const USERNAME_REGEX = /^[a-zA-Z0-9 _-]+$/

export const AVATAR_LIMITS = {
  colorMax: 14,
  eyesMax: 7,
  mouthMax: 7,
} as const

export interface ValidatedAvatarConfig {
  color: number
  eyes: number
  mouth: number
}

export const ROOM_LIMITS = {
  maxPlayers: { min: 2, max: 20, default: 8 },
  rounds: { min: 1, max: 10, default: 3 },
  drawTime: { min: 15, max: 240, default: 80 },
  wordCount: { min: 1, max: 5, default: 3 },
} as const

export interface ValidatedRoomSettings {
  isPrivate: boolean
  maxPlayers: number
  rounds: number
  drawTime: number
  wordCount: number
  progressiveHints: boolean
  language: SupportedLanguage
}

export function validateAvatar(input: unknown): ValidatedAvatarConfig | undefined {
  if (input === undefined || input === null) {
    return undefined
  }

  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError(400, 'Avatar must be an object', 'INVALID_AVATAR')
  }

  const raw = input as Record<string, unknown>

  const checkPart = (value: unknown, max: number, label: string): number => {
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > max
    ) {
      throw new AppError(
        400,
        `Avatar ${label} must be a whole number between 0 and ${max}`,
        'INVALID_AVATAR',
      )
    }
    return value
  }

  return {
    color: checkPart(raw.color, AVATAR_LIMITS.colorMax, 'color'),
    eyes: checkPart(raw.eyes, AVATAR_LIMITS.eyesMax, 'eyes'),
    mouth: checkPart(raw.mouth, AVATAR_LIMITS.mouthMax, 'mouth'),
  }
}

export function validateUsername(value: unknown): string {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Username is required', 'INVALID_USERNAME')
  }

  const trimmed = value.trim().replace(/\s+/g, ' ')

  if (trimmed.length < USERNAME_MIN_LENGTH) {
    throw new AppError(
      400,
      `Username must be at least ${USERNAME_MIN_LENGTH} characters long`,
      'INVALID_USERNAME',
    )
  }

  if (trimmed.length > USERNAME_MAX_LENGTH) {
    throw new AppError(
      400,
      `Username must be at most ${USERNAME_MAX_LENGTH} characters long`,
      'INVALID_USERNAME',
    )
  }

  if (!USERNAME_REGEX.test(trimmed)) {
    throw new AppError(
      400,
      'Username may only contain letters, numbers, spaces, hyphens, and underscores',
      'INVALID_USERNAME',
    )
  }

  return trimmed
}

export function validateRoomCode(value: unknown): string {
  const normalized = normalizeRoomCode(value)

  if (!ROOM_CODE_REGEX.test(normalized)) {
    throw new AppError(
      400,
      'Room code must be exactly 6 alphanumeric characters',
      'INVALID_ROOM_CODE',
    )
  }

  return normalized
}

export function validatePlayerId(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(400, 'playerId is required', 'INVALID_PLAYER_ID')
  }

  return value.trim()
}

function validateIntegerInRange(
  value: unknown,
  field: keyof typeof ROOM_LIMITS,
  label: string,
): number {
  const { min, max, default: fallback } = ROOM_LIMITS[field]

  if (value === undefined || value === null) {
    return fallback
  }

  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new AppError(
      400,
      `${label} must be a whole number between ${min} and ${max}`,
      'INVALID_ROOM_SETTINGS',
    )
  }

  if (value < min || value > max) {
    throw new AppError(
      400,
      `${label} must be between ${min} and ${max}`,
      'INVALID_ROOM_SETTINGS',
    )
  }

  return value
}

export function validateRoomSettings(input: unknown): ValidatedRoomSettings {
  if (input === undefined || input === null) {
    return {
      isPrivate: false,
      maxPlayers: ROOM_LIMITS.maxPlayers.default,
      rounds: ROOM_LIMITS.rounds.default,
      drawTime: ROOM_LIMITS.drawTime.default,
      wordCount: ROOM_LIMITS.wordCount.default,
      progressiveHints: false,
      language: DEFAULT_LANGUAGE,
    }
  }

  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError(
      400,
      'Room settings must be an object',
      'INVALID_ROOM_SETTINGS',
    )
  }

  const raw = input as Record<string, unknown>

  let isPrivate = false
  if (raw.isPrivate !== undefined && raw.isPrivate !== null) {
    if (typeof raw.isPrivate !== 'boolean') {
      throw new AppError(
        400,
        'isPrivate must be a boolean',
        'INVALID_ROOM_SETTINGS',
      )
    }
    isPrivate = raw.isPrivate
  }

  let progressiveHints = false
  if (raw.progressiveHints !== undefined && raw.progressiveHints !== null) {
    if (typeof raw.progressiveHints !== 'boolean') {
      throw new AppError(
        400,
        'progressiveHints must be a boolean',
        'INVALID_ROOM_SETTINGS',
      )
    }
    progressiveHints = raw.progressiveHints
  }

  let language: SupportedLanguage = DEFAULT_LANGUAGE
  if (raw.language !== undefined && raw.language !== null) {
    const normalized =
      typeof raw.language === 'string' ? raw.language.trim().toLowerCase() : raw.language
    if (!isSupportedLanguage(normalized)) {
      throw new AppError(
        400,
        `Language must be one of: ${SUPPORTED_LANGUAGES.join(', ')}`,
        'INVALID_ROOM_SETTINGS',
      )
    }
    language = normalized
  }

  return {
    isPrivate,
    maxPlayers: validateIntegerInRange(
      raw.maxPlayers,
      'maxPlayers',
      'Max players',
    ),
    rounds: validateIntegerInRange(raw.rounds, 'rounds', 'Rounds'),
    drawTime: validateIntegerInRange(raw.drawTime, 'drawTime', 'Draw time'),
    wordCount: validateIntegerInRange(raw.wordCount, 'wordCount', 'Word count'),
    progressiveHints,
    language,
  }
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
