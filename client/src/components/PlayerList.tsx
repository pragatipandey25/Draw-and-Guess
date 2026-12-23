import { CheckCircle2, Clock3, Crown } from 'lucide-react'
import type { RoomPlayer } from '../types/index.ts'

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
    <ul className="space-y-2.5" aria-label="Players in room">
      {players.map((player) => {
        const isHost = player.playerId === hostPlayerId
        const isCurrent = player.playerId === currentPlayerId

        return (
          <li
            key={player.playerId}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              isCurrent
                ? 'border-indigo-500/50 bg-indigo-500/10'
                : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-white">
                {player.username.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium text-white">
                    {player.username}
                  </span>
                  {isCurrent && (
                    <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 text-[11px] font-medium text-indigo-300">
                      You
                    </span>
                  )}
                  {isHost && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-500/30">
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      Host
                    </span>
                  )}
                </div>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                player.isReady
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-slate-800 text-slate-300 ring-1 ring-slate-700'
              }`}
            >
              {player.isReady ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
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
