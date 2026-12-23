import type { StoredPlayerSession } from '../types/index.ts'

const USERNAME_KEY = 'draw_and_guess_username'
const ROOM_SESSION_PREFIX = 'draw_and_guess_room_'

export function getSavedUsername(): string {
  try {
    return window.sessionStorage.getItem(USERNAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveUsername(username: string): void {
  try {
    window.sessionStorage.setItem(USERNAME_KEY, username)
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function getRoomSession(code: string): StoredPlayerSession | null {
  try {
    const raw = window.sessionStorage.getItem(
      `${ROOM_SESSION_PREFIX}${code.toUpperCase()}`,
    )
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<StoredPlayerSession>
    if (
      typeof parsed.playerId === 'string' &&
      typeof parsed.username === 'string'
    ) {
      return {
        playerId: parsed.playerId,
        username: parsed.username,
      }
    }
    return null
  } catch {
    return null
  }
}

export function saveRoomSession(
  code: string,
  session: StoredPlayerSession,
): void {
  try {
    window.sessionStorage.setItem(
      `${ROOM_SESSION_PREFIX}${code.toUpperCase()}`,
      JSON.stringify(session),
    )
    saveUsername(session.username)
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
