import crypto from 'crypto'
import { DEFAULT_LANGUAGE, type SupportedLanguage } from '../data/wordBanks'
import type { GuessHistoryEntry, GuessMessage } from '../types/guess.types'
import { AppError } from '../utils/appError'

export const GUESS_LIMITS = {
  maxGuessLength: 80,
  maxEntriesPerTurn: 100,
  rateLimitMaxEvents: 6,
  rateLimitWindowMs: 3000,
} as const

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const WHITESPACE_COLLAPSE_REGEX = /[\r\n\t]+/g
const APOSTROPHES_REGEX = /['’`]/g
const NON_ALNUM_SPACE_REGEX = /[^\p{L}\p{M}\p{N}\s]+/gu
const COMBINING_DIACRITICS_REGEX = /[\u0300-\u036f]/g

const roomGuessHistories = new Map<string, GuessHistoryEntry[]>()

interface RateLimitBucket {
  count: number
  windowStart: number
}

const guessRateLimits = new Map<string, RateLimitBucket>()

export function checkGuessRateLimit(socketId: string): boolean {
  const now = Date.now()
  const existing = guessRateLimits.get(socketId)

  if (!existing || now - existing.windowStart >= GUESS_LIMITS.rateLimitWindowMs) {
    guessRateLimits.set(socketId, { count: 1, windowStart: now })
    return true
  }

  if (existing.count >= GUESS_LIMITS.rateLimitMaxEvents) {
    return false
  }

  existing.count += 1
  return true
}

export function clearSocketGuessRateLimit(socketId: string): void {
  guessRateLimits.delete(socketId)
}

export function clearAllGuessRateLimits(): void {
  guessRateLimits.clear()
}

export function normalizeGuessForComparison(
  value: string,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): string {
  let normalized = value.normalize('NFKC').toLowerCase()

  if (language === 'hindi') {
    // Preserve Devanagari combining vowel signs (matras), halants, and nuktas.
    return normalized
      .replace(APOSTROPHES_REGEX, '')
      .replace(NON_ALNUM_SPACE_REGEX, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  // For Latin-script languages (English, Spanish, French, German), allow accent-friendly matching.
  if (language === 'german') {
    normalized = normalized.replace(/ß/g, 'ss')
  }

  return normalized
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS_REGEX, '')
    .normalize('NFC')
    .replace(APOSTROPHES_REGEX, '')
    .replace(NON_ALNUM_SPACE_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function sanitizeGuessDisplay(rawGuess: unknown): string {
  if (typeof rawGuess !== 'string') {
    throw new AppError(400, 'Guess must be a string', 'INVALID_GUESS_PAYLOAD')
  }

  const cleaned = rawGuess
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(WHITESPACE_COLLAPSE_REGEX, ' ')
    .trim()

  if (cleaned.length === 0) {
    throw new AppError(400, 'Guess cannot be empty', 'EMPTY_GUESS')
  }

  if (cleaned.length > GUESS_LIMITS.maxGuessLength) {
    throw new AppError(
      400,
      `Guess cannot exceed ${GUESS_LIMITS.maxGuessLength} characters`,
      'GUESS_TOO_LONG',
    )
  }

  if (normalizeGuessForComparison(cleaned).length === 0) {
    throw new AppError(
      400,
      'Guess must contain at least one letter or number',
      'EMPTY_GUESS',
    )
  }

  return cleaned
}

function appendEntry(roomCode: string, entry: GuessHistoryEntry): void {
  let history = roomGuessHistories.get(roomCode)
  if (!history) {
    history = []
    roomGuessHistories.set(roomCode, history)
  }

  if (history.length >= GUESS_LIMITS.maxEntriesPerTurn) {
    history.shift()
  }

  history.push(entry)
}

export function recordIncorrectGuess(
  rawRoomCode: string,
  playerId: string,
  username: string,
  displayGuess: string,
): GuessMessage {
  const roomCode = rawRoomCode.toUpperCase()
  const message: GuessMessage = {
    id: crypto.randomUUID(),
    roomCode,
    playerId,
    username,
    guess: displayGuess,
    timestamp: new Date().toISOString(),
  }

  appendEntry(roomCode, {
    type: 'incorrect',
    ...message,
  })

  return message
}

export function recordCorrectGuessNotice(
  rawRoomCode: string,
  playerId: string,
  username: string,
): { id: string; roomCode: string; playerId: string; username: string; timestamp: string } {
  const roomCode = rawRoomCode.toUpperCase()
  const notice = {
    id: crypto.randomUUID(),
    roomCode,
    playerId,
    username,
    timestamp: new Date().toISOString(),
  }

  appendEntry(roomCode, {
    type: 'correct',
    ...notice,
  })

  return notice
}

export function getGuessHistory(rawRoomCode: string): GuessHistoryEntry[] {
  const history = roomGuessHistories.get(rawRoomCode.toUpperCase())
  if (!history) {
    return []
  }

  return history.map((entry) => ({ ...entry }))
}

export function clearGuessHistory(rawRoomCode: string): void {
  roomGuessHistories.delete(rawRoomCode.toUpperCase())
}

export function clearAllGuessHistories(): void {
  roomGuessHistories.clear()
}
