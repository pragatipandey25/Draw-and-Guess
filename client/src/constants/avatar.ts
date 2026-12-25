import type { AvatarConfig } from '../types/index.ts'

export const AVATAR_COLORS = [
  { hex: '#ef4444', ring: '#fecaca', name: 'Coral Red' },
  { hex: '#f97316', ring: '#fed7aa', name: 'Tangerine' },
  { hex: '#facc15', ring: '#fef08a', name: 'Sunny Yellow' },
  { hex: '#22c55e', ring: '#bbf7d0', name: 'Fresh Green' },
  { hex: '#06b6d4', ring: '#a5f3fc', name: 'Aqua Cyan' },
  { hex: '#3b82f6', ring: '#bfdbfe', name: 'Sky Blue' },
  { hex: '#6366f1', ring: '#c7d2fe', name: 'Indigo' },
  { hex: '#8b5cf6', ring: '#ddd6fe', name: 'Violet' },
  { hex: '#d946ef', ring: '#f5d0fe', name: 'Berry' },
  { hex: '#ec4899', ring: '#fbcfe8', name: 'Bubblegum' },
  { hex: '#14b8a6', ring: '#99f6e4', name: 'Mint Teal' },
  { hex: '#84cc16', ring: '#d9f99d', name: 'Lime' },
  { hex: '#f43f5e', ring: '#fecdd3', name: 'Rose' },
  { hex: '#a855f7', ring: '#e9d5ff', name: 'Lavender' },
  { hex: '#0ea5e9', ring: '#bae6fd', name: 'Cerulean' },
] as const

export const AVATAR_EYE_COUNT = 8
export const AVATAR_MOUTH_COUNT = 8
export const AVATAR_COLOR_COUNT = AVATAR_COLORS.length

export const DEFAULT_AVATAR: AvatarConfig = {
  color: 14,
  eyes: 4,
  mouth: 0,
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

export function deterministicAvatar(seed: string): AvatarConfig {
  const h = hashString(seed || 'guest')
  return {
    color: h % AVATAR_COLOR_COUNT,
    eyes: (h >>> 4) % AVATAR_EYE_COUNT,
    mouth: (h >>> 8) % AVATAR_MOUTH_COUNT,
  }
}

export function randomAvatar(): AvatarConfig {
  return {
    color: Math.floor(Math.random() * AVATAR_COLOR_COUNT),
    eyes: Math.floor(Math.random() * AVATAR_EYE_COUNT),
    mouth: Math.floor(Math.random() * AVATAR_MOUTH_COUNT),
  }
}

export function clampAvatarConfig(input: Partial<AvatarConfig> | null | undefined): AvatarConfig | null {
  if (!input || typeof input !== 'object') {
    return null
  }
  const { color, eyes, mouth } = input
  if (
    typeof color !== 'number' ||
    !Number.isInteger(color) ||
    color < 0 ||
    color >= AVATAR_COLOR_COUNT ||
    typeof eyes !== 'number' ||
    !Number.isInteger(eyes) ||
    eyes < 0 ||
    eyes >= AVATAR_EYE_COUNT ||
    typeof mouth !== 'number' ||
    !Number.isInteger(mouth) ||
    mouth < 0 ||
    mouth >= AVATAR_MOUTH_COUNT
  ) {
    return null
  }
  return { color, eyes, mouth }
}
