import type { RoomSettings } from '../types/index.ts'

export const USERNAME_MIN_LENGTH = 2
export const USERNAME_MAX_LENGTH = 20
export const USERNAME_REGEX = /^[a-zA-Z0-9 _-]+$/

export const ROOM_CODE_LENGTH = 6
export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/

export const ROOM_LIMITS = {
  maxPlayers: { min: 2, max: 20, default: 8 },
  rounds: { min: 1, max: 10, default: 3 },
  drawTime: { min: 15, max: 240, default: 80 },
  wordCount: { min: 1, max: 5, default: 3 },
} as const

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  isPrivate: false,
  maxPlayers: ROOM_LIMITS.maxPlayers.default,
  rounds: ROOM_LIMITS.rounds.default,
  drawTime: ROOM_LIMITS.drawTime.default,
  wordCount: ROOM_LIMITS.wordCount.default,
  progressiveHints: false,
}

export function validateUsernameClient(value: string): string | null {
  const trimmed = value.trim().replace(/\s+/g, ' ')
  if (trimmed.length < USERNAME_MIN_LENGTH) {
    return `Username must be at least ${USERNAME_MIN_LENGTH} characters.`
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Username must be at most ${USERNAME_MAX_LENGTH} characters.`
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, spaces, hyphens, and underscores.'
  }
  return null
}

export function normalizeRoomCodeInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH)
}
