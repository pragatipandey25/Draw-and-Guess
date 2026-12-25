import { Brush, Crown, Trophy, WifiOff } from 'lucide-react'
import type { GamePlayerState } from '../types/index.ts'
import { PlayerAvatar } from './PlayerAvatar.tsx'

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

function getRankBadgeClass(rank: number, topScore: number): string {
  if (rank === 1 && topScore > 0) {
    return 'bg-amber-300 text-amber-950 ring-2 ring-amber-200'
  }
  if (rank === 2 && topScore > 0) {
    return 'bg-sky-200 text-sky-950 ring-2 ring-sky-100'
  }
  if (rank === 3 && topScore > 0) {
    return 'bg-rose-200 text-rose-950 ring-2 ring-rose-100'
  }
  return 'bg-slate-100 text-slate-600'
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
    <ul className="space-y-2.5" aria-label="Players and scores">
      {rankedPlayers.map(({ player, rank }) => {
        const isDrawer = player.playerId === currentDrawerId
        const isCurrent = player.playerId === currentPlayerId
        const isWinner =
          highlightWinners && player.score === topScore && players.length > 0

        return (
          <li
            key={player.playerId}
            className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3 py-2.5 transition ${
              isWinner
                ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-yellow-50 shadow-sm shadow-amber-100'
                : isDrawer
                  ? 'border-violet-400 bg-violet-50 shadow-sm shadow-violet-100'
                  : isCurrent
                    ? 'border-sky-300 bg-sky-50'
                    : 'border-slate-200/80 bg-white'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${getRankBadgeClass(rank, topScore)}`}
              >
                {rank}
              </span>
              <PlayerAvatar
                name={player.username}
                seed={player.playerId}
                avatar={player.avatar}
                size="sm"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1">
                  <span
                    className={`truncate text-sm font-bold ${
                      player.connected || isGameEnded
                        ? 'text-slate-800'
                        : 'text-slate-400'
                    }`}
                  >
                    {player.username}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-sky-200/80 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-900">
                      You
                    </span>
                  )}
                  {isWinner && (
                    <Trophy
                      className="h-3.5 w-3.5 text-amber-500"
                      aria-label="Winner"
                    />
                  )}
                  {player.isHost && (
                    <Crown
                      className="h-3.5 w-3.5 text-amber-500"
                      aria-label="Host"
                    />
                  )}
                  {isDrawer && (
                    <Brush
                      className="h-3.5 w-3.5 text-violet-500"
                      aria-label="Current drawer"
                    />
                  )}
                  {!player.connected && (
                    <WifiOff
                      className="h-3.5 w-3.5 text-rose-500"
                      aria-label="Disconnected"
                    />
                  )}
                </div>
                <p
                  className={`whitespace-nowrap text-[11px] font-bold ${
                    isWinner
                      ? 'text-amber-700'
                      : isDrawer
                        ? 'text-violet-600'
                        : !isGameEnded && !player.connected
                          ? 'text-rose-500'
                          : 'text-slate-500'
                  }`}
                >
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

            <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 font-mono text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              {player.score}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
