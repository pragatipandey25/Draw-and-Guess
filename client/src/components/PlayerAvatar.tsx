const AVATAR_STYLES = [
  'bg-sky-400 text-sky-950 ring-sky-200',
  'bg-violet-400 text-violet-950 ring-violet-200',
  'bg-rose-400 text-rose-950 ring-rose-200',
  'bg-emerald-400 text-emerald-950 ring-emerald-200',
  'bg-amber-300 text-amber-950 ring-amber-100',
  'bg-cyan-400 text-cyan-950 ring-cyan-200',
  'bg-fuchsia-400 text-fuchsia-950 ring-fuchsia-200',
  'bg-orange-400 text-orange-950 ring-orange-200',
] as const

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

interface PlayerAvatarProps {
  name: string
  seed: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs ring-2',
  md: 'h-10 w-10 text-sm ring-2',
  lg: 'h-12 w-12 text-base ring-3',
} as const

export function PlayerAvatar({ name, seed, size = 'md' }: PlayerAvatarProps) {
  const paletteClass = AVATAR_STYLES[hashString(seed) % AVATAR_STYLES.length]
  const initial = name.trim().slice(0, 1).toUpperCase() || '?'

  return (
    <span
      aria-hidden="true"
      className={`font-display inline-flex shrink-0 items-center justify-center rounded-full font-bold shadow-sm ${SIZE_CLASSES[size]} ${paletteClass}`}
    >
      {initial}
    </span>
  )
}
