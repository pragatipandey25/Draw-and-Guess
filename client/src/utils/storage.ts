import { clampAvatarConfig, DEFAULT_AVATAR } from '../constants/avatar.ts'
import type { AvatarConfig, StoredPlayerSession } from '../types/index.ts'

const USERNAME_KEY = 'draw_and_guess_username'
const AVATAR_KEY = 'draw_and_guess_avatar'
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

export function getSavedAvatar(): AvatarConfig {
  try {
    const raw = window.sessionStorage.getItem(AVATAR_KEY)
    if (!raw) {
      return DEFAULT_AVATAR
    }
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>
    return clampAvatarConfig(parsed) ?? DEFAULT_AVATAR
  } catch {
    return DEFAULT_AVATAR
  }
}

export function saveAvatar(avatar: AvatarConfig): void {
  try {
    const safe = clampAvatarConfig(avatar) ?? DEFAULT_AVATAR
    window.sessionStorage.setItem(AVATAR_KEY, JSON.stringify(safe))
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
    if (typeof parsed.username !== 'string') {
      return null
    }
    const avatar = clampAvatarConfig(parsed.avatar) ?? undefined

    if (parsed.isSpectator === true) {
      return {
        playerId: '',
        username: parsed.username,
        ...(avatar ? { avatar } : {}),
        isSpectator: true,
        ...(typeof parsed.spectatorId === 'string'
          ? { spectatorId: parsed.spectatorId }
          : {}),
      }
    }

    if (typeof parsed.playerId === 'string' && parsed.playerId.length > 0) {
      return {
        playerId: parsed.playerId,
        username: parsed.username,
        ...(avatar ? { avatar } : {}),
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
    if (session.avatar) {
      saveAvatar(session.avatar)
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
