import { Brush, Crown, Trophy, WifiOff } from 'lucide-react'
import type { GamePlayerState } from '../types/index.ts'

interface GameScoreboardProps {
  players: GamePlayerState[]
  currentDrawerId: string | null
  currentPlayerId?: string
  highlightWinners?: boolean
  isGameEnded?: boolean
}

function sortAndRankPlayers(
  players: readonly GamePlayerState[],
): Array<{ player: GamePlayerState; rank: number }> {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score
    }
    const nameDiff = a.username.localeCompare(b.username)
    if (nameDiff !== 0) {
      return nameDiff
    }
    return a.playerId.localeCompare(b.playerId)
  })

  const ranked: Array<{ player: GamePlayerState; rank: number }> = []
  let currentRank = 0
  let previousScore: number | null = null

  for (let i = 0; i < sorted.length; i += 1) {
    const player = sorted[i]
    if (previousScore === null || player.score < previousScore) {
      currentRank = i + 1
      previousScore = player.score
    }
    ranked.push({ player, rank: currentRank })
  }

  return ranked
}

export function GameScoreboard({
  players,
  currentDrawerId,
  currentPlayerId,
  highlightWinners = false,
  isGameEnded = false,
}: GameScoreboardProps) {
  const rankedPlayers = sortAndRankPlayers(players)
  const topScore = rankedPlayers[0]?.player.score ?? 0

  return (
    <ul className="space-y-2" aria-label="Players and scores">
      {rankedPlayers.map(({ player, rank }) => {
        const isDrawer = player.playerId === currentDrawerId
        const isCurrent = player.playerId === currentPlayerId
        const isWinner =
          highlightWinners && player.score === topScore && players.length > 0

        return (
          <li
            key={player.playerId}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
              isWinner
                ? 'border-amber-500/50 bg-amber-500/10'
                : isDrawer
                  ? 'border-indigo-500/50 bg-indigo-500/10'
                  : isCurrent
                    ? 'border-slate-700 bg-slate-800/70'
                    : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`w-6 text-center font-mono text-xs font-bold ${
                  rank === 1 && players.length > 0 && topScore > 0
                    ? 'text-amber-300'
                    : 'text-slate-400'
                }`}
              >
                #{rank}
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
                  {isWinner && (
                    <Trophy
                      className="h-3.5 w-3.5 text-amber-300"
                      aria-label="Winner"
                    />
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
                  {isWinner
                    ? 'Winner'
                    : isGameEnded
                      ? 'Finished'
                      : isDrawer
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
