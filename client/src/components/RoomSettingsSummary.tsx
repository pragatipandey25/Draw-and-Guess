import { Clock, Globe, Hash, ListOrdered, Lock, Users } from 'lucide-react'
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
      label: 'Visibility',
      value: settings.isPrivate ? 'Private' : 'Public',
      icon: settings.isPrivate ? Lock : Globe,
    },
    {
      label: 'Players',
      value: `${playerCount} / ${settings.maxPlayers}`,
      icon: Users,
    },
    {
      label: 'Rounds',
      value: String(settings.rounds),
      icon: ListOrdered,
    },
    {
      label: 'Draw Time',
      value: `${settings.drawTime}s`,
      icon: Clock,
    },
    {
      label: 'Word Choices',
      value: String(settings.wordCount),
      icon: Hash,
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
        >
          <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-400">
            <Icon className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
            <span>{label}</span>
          </div>
          <p className="text-sm font-semibold text-white">{value}</p>
        </div>
      ))}
    </div>
  )
}
