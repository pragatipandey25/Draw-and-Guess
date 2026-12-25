import {
  AVATAR_COLORS,
  AVATAR_EYE_COUNT,
  AVATAR_MOUTH_COUNT,
  deterministicAvatar,
} from '../constants/avatar.ts'
import type { AvatarConfig } from '../types/index.ts'

interface PlayerAvatarProps {
  name: string
  seed: string
  avatar?: AvatarConfig
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
  xl: 'h-24 w-24 sm:h-28 sm:w-28',
} as const

function renderEyes(eyes: number) {
  switch (eyes % AVATAR_EYE_COUNT) {
    case 0: // classic dots
      return (
        <>
          <circle cx="23" cy="25" r="3" fill="#0f172a" />
          <circle cx="41" cy="25" r="3" fill="#0f172a" />
          <circle cx="24" cy="24" r="1" fill="#ffffff" />
          <circle cx="42" cy="24" r="1" fill="#ffffff" />
        </>
      )
    case 1: // happy arcs
      return (
        <>
          <path d="M18 26 Q23 19 28 26" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M36 26 Q41 19 46 26" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      )
    case 2: // wink
      return (
        <>
          <circle cx="23" cy="25" r="3" fill="#0f172a" />
          <circle cx="24" cy="24" r="1" fill="#ffffff" />
          <path d="M36 25 Q41 21 46 25" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      )
    case 3: // cool sunglasses
      return (
        <>
          <line x1="12" y1="22" x2="52" y2="22" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <rect x="14" y="20" width="16" height="10" rx="3.5" fill="#0f172a" />
          <rect x="34" y="20" width="16" height="10" rx="3.5" fill="#0f172a" />
          <rect x="17" y="22" width="4" height="2" rx="1" fill="#38bdf8" opacity="0.8" />
          <rect x="37" y="22" width="4" height="2" rx="1" fill="#38bdf8" opacity="0.8" />
        </>
      )
    case 4: // wide cartoon eyes
      return (
        <>
          <circle cx="23" cy="24" r="5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="41" cy="24" r="5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="24" cy="24.5" r="2.4" fill="#0f172a" />
          <circle cx="40" cy="24.5" r="2.4" fill="#0f172a" />
        </>
      )
    case 5: // star eyes
      return (
        <>
          <polygon points="23,18 24.8,22.2 29.3,22.6 25.9,25.5 26.9,29.8 23,27.5 19.1,29.8 20.1,25.5 16.7,22.6 21.2,22.2" fill="#0f172a" />
          <polygon points="41,18 42.8,22.2 47.3,22.6 43.9,25.5 44.9,29.8 41,27.5 37.1,29.8 38.1,25.5 34.7,22.6 39.2,22.2" fill="#0f172a" />
        </>
      )
    case 6: // determined brows
      return (
        <>
          <path d="M17 19 L28 22.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M47 19 L36 22.5" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="23" cy="26.5" r="2.8" fill="#0f172a" />
          <circle cx="41" cy="26.5" r="2.8" fill="#0f172a" />
        </>
      )
    case 7: // surprised rings
    default:
      return (
        <>
          <circle cx="23" cy="24" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="41" cy="24" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="23" cy="24" r="1.8" fill="#0f172a" />
          <circle cx="41" cy="24" r="1.8" fill="#0f172a" />
        </>
      )
  }
}

function renderMouth(mouth: number) {
  switch (mouth % AVATAR_MOUTH_COUNT) {
    case 0: // happy smile
      return (
        <path d="M21 38 Q32 48 43 38" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      )
    case 1: // open laugh
      return (
        <>
          <path d="M21 37 Q32 50 43 37 Z" fill="#0f172a" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 42 Q32 46 38 42" fill="#fb7185" />
        </>
      )
    case 2: // cheeky tongue
      return (
        <>
          <path d="M22 39 Q32 45 42 39" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M31 42 C31 48 39 48 39 41" fill="#fb7185" stroke="#0f172a" strokeWidth="2" />
        </>
      )
    case 3: // Ooh surprised
      return (
        <ellipse cx="32" cy="41" rx="5.5" ry="6" fill="#0f172a" />
      )
    case 4: // goofy toothy grin
      return (
        <>
          <rect x="20" y="36" width="24" height="10" rx="5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="20" y1="41" x2="44" y2="41" stroke="#0f172a" strokeWidth="1.8" />
          <line x1="28" y1="36" x2="28" y2="46" stroke="#0f172a" strokeWidth="1.8" />
          <line x1="36" y1="36" x2="36" y2="46" stroke="#0f172a" strokeWidth="1.8" />
        </>
      )
    case 5: // cat / w-smile
      return (
        <path d="M21 39 Q26.5 45 32 39 Q37.5 45 43 39" stroke="#0f172a" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )
    case 6: // flat smirk
      return (
        <path d="M22 41 L42 38" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
      )
    case 7: // wavy nervous
    default:
      return (
        <path d="M21 41 Q25 36 28.5 41 Q32 46 35.5 41 Q39 36 43 41" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )
  }
}

export function PlayerAvatar({
  name,
  seed,
  avatar,
  size = 'md',
}: PlayerAvatarProps) {
  const resolved = avatar ?? deterministicAvatar(seed)
  const palette = AVATAR_COLORS[resolved.color % AVATAR_COLORS.length]

  return (
    <span
      role="img"
      aria-label={`${name || 'Player'} avatar`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full shadow-sm ${SIZE_CLASSES[size]}`}
      style={{
        boxShadow: `0 0 0 ${size === 'xl' ? '5px' : '2.5px'} ${palette.ring}, 0 3px 8px rgba(15,23,42,0.16)`,
      }}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r="29"
          fill={palette.hex}
          stroke="#0f172a"
          strokeWidth="3.5"
        />
        <ellipse
          cx="22"
          cy="14"
          rx="10"
          ry="4.5"
          fill="#ffffff"
          opacity="0.28"
          transform="rotate(-18 22 14)"
        />
        <circle cx="15" cy="34" r="4" fill="#ffffff" opacity="0.25" />
        <circle cx="49" cy="34" r="4" fill="#ffffff" opacity="0.25" />
        {renderEyes(resolved.eyes)}
        {renderMouth(resolved.mouth)}
      </svg>
    </span>
  )
}
