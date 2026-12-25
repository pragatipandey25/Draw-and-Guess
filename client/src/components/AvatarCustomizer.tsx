import { ChevronLeft, ChevronRight, Dices } from 'lucide-react'
import {
  AVATAR_COLOR_COUNT,
  AVATAR_COLORS,
  AVATAR_EYE_COUNT,
  AVATAR_MOUTH_COUNT,
  randomAvatar,
} from '../constants/avatar.ts'
import type { AvatarConfig } from '../types/index.ts'
import { PlayerAvatar } from './PlayerAvatar.tsx'

interface AvatarCustomizerProps {
  username: string
  avatar: AvatarConfig
  onChange: (next: AvatarConfig) => void
}

function wrapIndex(value: number, delta: number, count: number): number {
  return (value + delta + count) % count
}

export function AvatarCustomizer({
  username,
  avatar,
  onChange,
}: AvatarCustomizerProps) {
  const rows: Array<{
    key: keyof AvatarConfig
    label: string
    count: number
  }> = [
    { key: 'eyes', label: 'Eyes', count: AVATAR_EYE_COUNT },
    { key: 'mouth', label: 'Mouth', count: AVATAR_MOUTH_COUNT },
    { key: 'color', label: 'Color', count: AVATAR_COLOR_COUNT },
  ]

  const activeColor = AVATAR_COLORS[avatar.color % AVATAR_COLOR_COUNT]

  return (
    <div className="rounded-2xl border-2 border-slate-200/90 bg-slate-50/90 p-3.5 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          Your Avatar
        </span>
        <button
          type="button"
          onClick={() => onChange(randomAvatar())}
          className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 border-b-3 border-b-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
        >
          <Dices className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
          Random
        </button>
      </div>

      {/* Desktop / Tablet: Skribbl side-by-side layout */}
      <div className="hidden items-center justify-center gap-6 sm:flex">
        <div className="flex flex-col gap-2.5">
          {rows.map(({ key, label, count }) => (
            <div key={key} className="flex items-center gap-2">
              <span className="w-12 text-right text-xs font-bold text-slate-600">
                {label}
              </span>
              <button
                type="button"
                aria-label={`Previous ${label.toLowerCase()}`}
                onClick={() =>
                  onChange({
                    ...avatar,
                    [key]: wrapIndex(avatar[key], -1, count),
                  })
                }
                className="btn-3d flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 border-b-3 border-b-slate-300 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="my-1 flex flex-col items-center">
          <PlayerAvatar
            name={username || 'You'}
            seed={username || 'guest'}
            avatar={avatar}
            size="xl"
          />
          <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600 ring-1 ring-slate-200">
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-slate-900/20"
              style={{ backgroundColor: activeColor.hex }}
            />
            {activeColor.name}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {rows.map(({ key, label, count }) => (
            <div key={key} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Next ${label.toLowerCase()}`}
                onClick={() =>
                  onChange({
                    ...avatar,
                    [key]: wrapIndex(avatar[key], 1, count),
                  })
                }
                className="btn-3d flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 border-b-3 border-b-slate-300 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[34px] font-mono text-xs font-bold text-slate-600">
                {avatar[key] + 1}/{count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile: clean centered preview + aligned 3-row steppers */}
      <div className="flex flex-col items-center gap-3 sm:hidden">
        <div className="flex flex-col items-center">
          <PlayerAvatar
            name={username || 'You'}
            seed={username || 'guest'}
            avatar={avatar}
            size="xl"
          />
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600 ring-1 ring-slate-200">
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-slate-900/20"
              style={{ backgroundColor: activeColor.hex }}
            />
            {activeColor.name}
          </span>
        </div>

        <div className="w-full max-w-[260px] space-y-2">
          {rows.map(({ key, label, count }) => (
            <div
              key={key}
              className="grid grid-cols-[52px_32px_1fr_32px] items-center gap-2"
            >
              <span className="text-xs font-bold text-slate-600">{label}</span>
              <button
                type="button"
                aria-label={`Previous ${label.toLowerCase()} mobile`}
                onClick={() =>
                  onChange({
                    ...avatar,
                    [key]: wrapIndex(avatar[key], -1, count),
                  })
                }
                className="btn-3d flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 border-b-3 border-b-slate-300 bg-white text-slate-700"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-center font-mono text-xs font-bold text-slate-600">
                {avatar[key] + 1}/{count}
              </span>
              <button
                type="button"
                aria-label={`Next ${label.toLowerCase()} mobile`}
                onClick={() =>
                  onChange({
                    ...avatar,
                    [key]: wrapIndex(avatar[key], 1, count),
                  })
                }
                className="btn-3d flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 border-b-3 border-b-slate-300 bg-white text-slate-700"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Quick color swatches */}
      <div
        className="mt-3 flex flex-wrap items-center justify-center gap-1.5"
        role="group"
        aria-label="Avatar color swatches"
      >
        {AVATAR_COLORS.map((swatch, index) => {
          const active = avatar.color === index
          return (
            <button
              key={swatch.name}
              type="button"
              title={swatch.name}
              aria-label={`Select avatar color ${swatch.name}`}
              aria-pressed={active}
              onClick={() => onChange({ ...avatar, color: index })}
              className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                active
                  ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                  : 'ring-1 ring-slate-900/20'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          )
        })}
      </div>
    </div>
  )
}
