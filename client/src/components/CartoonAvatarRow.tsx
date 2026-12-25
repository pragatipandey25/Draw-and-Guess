interface CartoonAvatarSpec {
  id: string
  bg: string
  cheeks: string
  eyes: 'happy' | 'wink' | 'shades' | 'wide' | 'star' | 'silly' | 'chill'
  mouth: 'smile' | 'grin' | 'open' | 'tongue' | 'wow'
  delay: string
}

const AVATAR_SPECS: readonly CartoonAvatarSpec[] = [
  { id: 'av1', bg: '#fb7185', cheeks: '#fecdd3', eyes: 'happy', mouth: 'smile', delay: '0s' },
  { id: 'av2', bg: '#fb923c', cheeks: '#fed7aa', eyes: 'wink', mouth: 'tongue', delay: '0.25s' },
  { id: 'av3', bg: '#facc15', cheeks: '#fef08a', eyes: 'shades', mouth: 'smile', delay: '0.5s' },
  { id: 'av4', bg: '#34d399', cheeks: '#a7f3d0', eyes: 'wide', mouth: 'grin', delay: '0.75s' },
  { id: 'av5', bg: '#38bdf8', cheeks: '#bae6fd', eyes: 'star', mouth: 'open', delay: '1.0s' },
  { id: 'av6', bg: '#a78bfa', cheeks: '#ddd6fe', eyes: 'silly', mouth: 'wow', delay: '1.25s' },
  { id: 'av7', bg: '#f472b6', cheeks: '#fbcfe8', eyes: 'chill', mouth: 'smile', delay: '1.5s' },
] as const

function renderEyes(type: CartoonAvatarSpec['eyes']) {
  switch (type) {
    case 'shades':
      return (
        <g>
          <rect x="12" y="18" width="13" height="9" rx="3" fill="#0f172a" />
          <rect x="29" y="18" width="13" height="9" rx="3" fill="#0f172a" />
          <line x1="25" y1="21" x2="29" y2="21" stroke="#0f172a" strokeWidth="3" />
          <line x1="15" y1="21" x2="18" y2="21" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          <line x1="32" y1="21" x2="35" y2="21" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        </g>
      )
    case 'wink':
      return (
        <g>
          <circle cx="19" cy="22" r="3.2" fill="#0f172a" />
          <circle cx="18" cy="20.8" r="1.1" fill="#ffffff" />
          <path d="M31 23 Q35 18.5 39 23" fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'wide':
      return (
        <g>
          <circle cx="19" cy="22" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="35" cy="22" r="5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="20" cy="22" r="2.2" fill="#0f172a" />
          <circle cx="36" cy="22" r="2.2" fill="#0f172a" />
        </g>
      )
    case 'star':
      return (
        <g fill="#0f172a">
          <path d="M19 16 L20.7 20 L25 20.4 L21.7 23.2 L22.7 27.4 L19 25.1 L15.3 27.4 L16.3 23.2 L13 20.4 L17.3 20 Z" />
          <path d="M35 16 L36.7 20 L41 20.4 L37.7 23.2 L38.7 27.4 L35 25.1 L31.3 27.4 L32.3 23.2 L29 20.4 L33.3 20 Z" />
        </g>
      )
    case 'silly':
      return (
        <g>
          <circle cx="19" cy="21" r="3.4" fill="#0f172a" />
          <circle cx="35" cy="23.5" r="3.4" fill="#0f172a" />
          <circle cx="18" cy="19.8" r="1.2" fill="#ffffff" />
          <circle cx="34" cy="22.3" r="1.2" fill="#ffffff" />
        </g>
      )
    case 'chill':
      return (
        <g fill="none" stroke="#0f172a" strokeWidth="3" strokeLinecap="round">
          <path d="M14 23 Q19 18 24 23" />
          <path d="M30 23 Q35 18 40 23" />
        </g>
      )
    case 'happy':
    default:
      return (
        <g>
          <circle cx="19" cy="22" r="3.2" fill="#0f172a" />
          <circle cx="35" cy="22" r="3.2" fill="#0f172a" />
          <circle cx="18" cy="20.8" r="1.1" fill="#ffffff" />
          <circle cx="34" cy="20.8" r="1.1" fill="#ffffff" />
        </g>
      )
  }
}

function renderMouth(type: CartoonAvatarSpec['mouth']) {
  switch (type) {
    case 'tongue':
      return (
        <g>
          <path d="M18 33 Q27 41 36 33" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M25 36.5 Q27 45 31 36.5" fill="#fb7185" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
        </g>
      )
    case 'grin':
      return (
        <g>
          <path d="M16 32 Q27 42 38 32 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="20" y1="35.5" x2="34" y2="35.5" stroke="#0f172a" strokeWidth="1.5" />
        </g>
      )
    case 'open':
      return <path d="M19 32 Q27 43 35 32 Z" fill="#9f1239" stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
    case 'wow':
      return <ellipse cx="27" cy="35" rx="4.5" ry="5.5" fill="#0f172a" />
    case 'smile':
    default:
      return <path d="M18 32 Q27 40 36 32" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
  }
}

export function CartoonAvatarRow() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5"
    >
      {AVATAR_SPECS.map((avatar) => (
        <div
          key={avatar.id}
          style={{ animationDelay: avatar.delay }}
          className="avatar-bob transition-transform duration-200 hover:-translate-y-1 hover:scale-110 hover:rotate-3"
        >
          <svg
            viewBox="0 0 54 54"
            className="h-8 w-8 drop-shadow-[0_3px_0_rgba(15,23,42,0.2)] sm:h-10 sm:w-10"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle
              cx="27"
              cy="27"
              r="24"
              fill={avatar.bg}
              stroke="#0f172a"
              strokeWidth="3"
            />
            <ellipse cx="13" cy="29" rx="4" ry="2.4" fill={avatar.cheeks} opacity="0.85" />
            <ellipse cx="41" cy="29" rx="4" ry="2.4" fill={avatar.cheeks} opacity="0.85" />
            {renderEyes(avatar.eyes)}
            {renderMouth(avatar.mouth)}
          </svg>
        </div>
      ))}
    </div>
  )
}
