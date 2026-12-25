import { CheckCircle2, Clock3, Crown } from 'lucide-react'
import type { RoomPlayer } from '../types/index.ts'
import { PlayerAvatar } from './PlayerAvatar.tsx'

interface PlayerListProps {
  players: RoomPlayer[]
  hostPlayerId: string
  currentPlayerId?: string
}

export function PlayerList({
  players,
  hostPlayerId,
  currentPlayerId,
}: PlayerListProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2" aria-label="Players in room">
      {players.map((player) => {
        const isHost = player.playerId === hostPlayerId
        const isCurrent = player.playerId === currentPlayerId

        return (
          <li
            key={player.playerId}
            className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 transition ${
              isCurrent
                ? 'border-sky-300 bg-sky-50 shadow-sm shadow-sky-100'
                : player.isReady
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <PlayerAvatar
                name={player.username}
                seed={player.playerId}
                avatar={player.avatar}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-bold text-slate-800">
                    {player.username}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-sky-200/80 px-2 py-0.5 text-[10px] font-extrabold text-sky-900">
                      You
                    </span>
                  )}
                </div>
                {isHost && (
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-300">
                    <Crown className="h-3 w-3" aria-hidden="true" />
                    Host
                  </span>
                )}
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                player.isReady
                  ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                  : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
              }`}
            >
              {player.isReady ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Ready
                </>
              ) : (
                <>
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Waiting
                </>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
