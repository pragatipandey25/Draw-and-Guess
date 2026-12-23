import crypto from 'crypto'

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const ROOM_CODE_LENGTH = 6
export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/

export function generateRoomCode(): string {
  let code = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const index = crypto.randomInt(0, ROOM_CODE_ALPHABET.length)
    code += ROOM_CODE_ALPHABET[index]
  }
  return code
}

export function normalizeRoomCode(value: unknown): string {
  if (typeof value !== 'string') {
    return ''
  }
  return value.trim().toUpperCase()
}
