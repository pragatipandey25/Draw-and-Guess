import {
  Clock,
  Globe,
  Hash,
  Languages,
  Lightbulb,
  ListOrdered,
  Lock,
  Users,
} from 'lucide-react'
import { getLanguageLabel } from '../constants/room.ts'
import type { RoomSettings } from '../types/index.ts'

interface RoomSettingsSummaryProps {
  settings: RoomSettings
  playerCount: number
}

export function RoomSettingsSummary({
  settings,
  playerCount,
}: RoomSettingsSummaryProps) {
  const items = [
    {
      label: 'Language',
      value: getLanguageLabel(settings.language),
      icon: Languages,
      style: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Visibility',
      value: settings.isPrivate ? 'Private' : 'Public',
      icon: settings.isPrivate ? Lock : Globe,
      style: 'border-violet-200 bg-violet-50 text-violet-700',
    },
    {
      label: 'Players',
      value: `${playerCount} / ${settings.maxPlayers}`,
      icon: Users,
      style: 'border-sky-200 bg-sky-50 text-sky-700',
    },
    {
      label: 'Rounds',
      value: String(settings.rounds),
      icon: ListOrdered,
      style: 'border-amber-200 bg-amber-50 text-amber-700',
    },
    {
      label: 'Draw Time',
      value: `${settings.drawTime}s`,
      icon: Clock,
      style: 'border-rose-200 bg-rose-50 text-rose-600',
    },
    {
      label: 'Word Choices',
      value: String(settings.wordCount),
      icon: Hash,
      style: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Hints',
      value: settings.progressiveHints ? 'On' : 'Off',
      icon: Lightbulb,
      style: settings.progressiveHints
        ? 'border-amber-300 bg-amber-100/80 text-amber-800'
        : 'border-slate-200 bg-slate-50 text-slate-500',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {items.map(({ label, value, icon: Icon, style }) => (
        <div
          key={label}
          className={`rounded-2xl border-2 px-3 py-2.5 ${style}`}
        >
          <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold opacity-80">
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </div>
          <p className="font-display text-sm font-bold text-slate-800 sm:text-base">
            {value}
          </p>
        </div>
      ))}
    </div>
  )
}
