import crypto from 'crypto'
import type { ChatMessage } from '../types/chat.types'
import { AppError } from '../utils/appError'

export const CHAT_LIMITS = {
  maxMessageLength: 200,
  maxMessagesPerRoom: 100,
  rateLimitMaxEvents: 5,
  rateLimitWindowMs: 3000,
} as const

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const WHITESPACE_COLLAPSE_REGEX = /[\r\n\t]+/g

const roomChatHistories = new Map<string, ChatMessage[]>()

interface RateLimitBucket {
  count: number
  windowStart: number
}

const chatRateLimits = new Map<string, RateLimitBucket>()

export function checkChatRateLimit(socketId: string): boolean {
  const now = Date.now()
  const existing = chatRateLimits.get(socketId)

  if (!existing || now - existing.windowStart >= CHAT_LIMITS.rateLimitWindowMs) {
    chatRateLimits.set(socketId, { count: 1, windowStart: now })
    return true
  }

  if (existing.count >= CHAT_LIMITS.rateLimitMaxEvents) {
    return false
  }

  existing.count += 1
  return true
}

export function clearSocketChatRateLimit(socketId: string): void {
  chatRateLimits.delete(socketId)
}

export function clearAllChatRateLimits(): void {
  chatRateLimits.clear()
}

export function sanitizeChatMessage(rawMessage: unknown): string {
  if (typeof rawMessage !== 'string') {
    throw new AppError(400, 'Message must be a string', 'INVALID_CHAT_PAYLOAD')
  }

  const cleaned = rawMessage
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(WHITESPACE_COLLAPSE_REGEX, ' ')
    .trim()

  if (cleaned.length === 0) {
    throw new AppError(400, 'Message cannot be empty', 'EMPTY_MESSAGE')
  }

  if (cleaned.length > CHAT_LIMITS.maxMessageLength) {
    throw new AppError(
      400,
      `Message cannot exceed ${CHAT_LIMITS.maxMessageLength} characters`,
      'MESSAGE_TOO_LONG',
    )
  }

  return cleaned
}

export function addChatMessage(
  rawRoomCode: string,
  playerId: string,
  username: string,
  rawMessage: unknown,
  isSpectator?: boolean,
): ChatMessage {
  const roomCode = rawRoomCode.toUpperCase()
  const message = sanitizeChatMessage(rawMessage)

  const entry: ChatMessage = {
    id: crypto.randomUUID(),
    roomCode,
    playerId,
    username,
    message,
    timestamp: new Date().toISOString(),
    ...(isSpectator ? { isSpectator: true } : {}),
  }

  let history = roomChatHistories.get(roomCode)
  if (!history) {
    history = []
    roomChatHistories.set(roomCode, history)
  }

  if (history.length >= CHAT_LIMITS.maxMessagesPerRoom) {
    history.shift()
  }

  history.push(entry)
  return entry
}

export function getChatHistory(rawRoomCode: string): ChatMessage[] {
  const history = roomChatHistories.get(rawRoomCode.toUpperCase())
  if (!history) {
    return []
  }

  return history.map((entry) => ({ ...entry }))
}

export function deleteChatHistory(rawRoomCode: string): void {
  roomChatHistories.delete(rawRoomCode.toUpperCase())
}

export function clearAllChatHistories(): void {
  roomChatHistories.clear()
}
