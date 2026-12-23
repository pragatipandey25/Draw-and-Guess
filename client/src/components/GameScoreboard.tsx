import { Brush, Crown, WifiOff } from 'lucide-react'
import type { GamePlayerState } from '../types/index.ts'

interface GameScoreboardProps {
  players: GamePlayerState[]
  currentDrawerId: string | null
  currentPlayerId?: string
}

export function GameScoreboard({
  players,
  currentDrawerId,
  currentPlayerId,
}: GameScoreboardProps) {
  const rankedPlayers = [...players].sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    return a.username.localeCompare(b.username)
  })

  return (
    <ul className="space-y-2" aria-label="Players and scores">
      {rankedPlayers.map((player, index) => {
        const isDrawer = player.playerId === currentDrawerId
        const isCurrent = player.playerId === currentPlayerId

        return (
          <li
            key={player.playerId}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
              isDrawer
                ? 'border-indigo-500/50 bg-indigo-500/10'
                : isCurrent
                  ? 'border-slate-700 bg-slate-800/70'
                  : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="w-5 text-center font-mono text-xs font-semibold text-slate-400">
                #{index + 1}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`truncate text-sm font-medium ${
                      player.connected ? 'text-white' : 'text-slate-400'
                    }`}
                  >
                    {player.username}
                  </span>
                  {isCurrent && (
                    <span className="rounded bg-indigo-500/20 px-1 py-0.5 text-[10px] font-medium text-indigo-300">
                      You
                    </span>
                  )}
                  {player.isHost && (
                    <Crown
                      className="h-3.5 w-3.5 text-amber-400"
                      aria-label="Host"
                    />
                  )}
                  {isDrawer && (
                    <Brush
                      className="h-3.5 w-3.5 text-indigo-400"
                      aria-label="Current drawer"
                    />
                  )}
                  {!player.connected && (
                    <WifiOff
                      className="h-3.5 w-3.5 text-rose-400"
                      aria-label="Disconnected"
                    />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isDrawer
                    ? 'Drawing now'
                    : player.connected
                      ? 'Waiting'
                      : 'Disconnected'}
                </p>
              </div>
            </div>

            <span className="shrink-0 font-mono text-sm font-bold text-emerald-300">
              {player.score}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
