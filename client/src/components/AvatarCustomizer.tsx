import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Dices } from 'lucide-react'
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
  const [isFaceOpen, setIsFaceOpen] = useState(false)

  const faceControls: Array<{
    key: 'eyes' | 'mouth'
    label: string
    count: number
  }> = [
    { key: 'eyes', label: 'Eyes', count: AVATAR_EYE_COUNT },
    { key: 'mouth', label: 'Mouth', count: AVATAR_MOUTH_COUNT },
  ]

  return (
    <div className="rounded-2xl border-2 border-slate-200/90 bg-slate-50/90 px-3 py-2.5 sm:px-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
        {/* Preview + Random button side-by-side */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-start">
          <div className="flex items-center gap-2.5">
            <PlayerAvatar
              name={username || 'You'}
              seed={username || 'guest'}
              avatar={avatar}
              size="lg"
            />
            <button
              type="button"
              aria-label="Randomize avatar"
              onClick={() => onChange(randomAvatar())}
              className="btn-3d inline-flex items-center gap-1 rounded-xl border-2 border-slate-200 border-b-2 border-b-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
            >
              <Dices className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
              Random
            </button>
          </div>

          <button
            type="button"
            aria-expanded={isFaceOpen}
            aria-controls="avatar-face-options"
            onClick={() => setIsFaceOpen((prev) => !prev)}
            className="btn-3d inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800 sm:hidden"
          >
            Eyes &amp; Mouth
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${isFaceOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* 15 compact color swatches + desktop expandable trigger */}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:border-l sm:border-slate-200/80 sm:pl-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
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
                  className={`h-[18px] w-[18px] rounded-full transition-transform hover:scale-110 sm:h-4 sm:w-4 ${
                    active
                      ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                      : 'ring-1 ring-slate-900/20'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              )
            })}
          </div>

          <div className="hidden items-center justify-between gap-2 sm:flex">
            <span className="truncate text-[11px] font-semibold text-slate-500">
              {AVATAR_COLORS[avatar.color % AVATAR_COLOR_COUNT].name}
            </span>
            <button
              type="button"
              aria-expanded={isFaceOpen}
              aria-controls="avatar-face-options"
              onClick={() => setIsFaceOpen((prev) => !prev)}
              className="btn-3d inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
            >
              Eyes &amp; Mouth
              <ChevronDown
                className={`h-3 w-3 transition-transform ${isFaceOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Eyes & Mouth steppers (collapsed by default) */}
      {isFaceOpen && (
        <div
          id="avatar-face-options"
          className="mt-2.5 grid grid-cols-1 gap-2 border-t border-slate-200/80 pt-2.5 sm:grid-cols-2 sm:gap-3"
        >
          {faceControls.map(({ key, label, count }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-2.5 py-1.5"
            >
              <span className="text-xs font-bold text-slate-600">{label}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Previous ${label.toLowerCase()}`}
                  onClick={() =>
                    onChange({
                      ...avatar,
                      [key]: wrapIndex(avatar[key], -1, count),
                    })
                  }
                  className="btn-3d flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="min-w-[28px] text-center font-mono text-[11px] font-bold text-slate-600">
                  {avatar[key] + 1}/{count}
                </span>
                <button
                  type="button"
                  aria-label={`Next ${label.toLowerCase()}`}
                  onClick={() =>
                    onChange({
                      ...avatar,
                      [key]: wrapIndex(avatar[key], 1, count),
                    })
                  }
                  className="btn-3d flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
