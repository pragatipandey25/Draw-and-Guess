import type { GamePlayerState } from '../types/game.types'

export const SCORING_RULES = {
  guesserBasePoints: 100,
  drawerPointsPerCorrectGuess: 50,
} as const

export function calculateGuesserPoints(remainingSeconds: number): number {
  const safeRemaining = Number.isFinite(remainingSeconds)
    ? Math.max(0, Math.floor(remainingSeconds))
    : 0
  return SCORING_RULES.guesserBasePoints + safeRemaining
}

export function calculateDrawerPointsPerGuess(): number {
  return SCORING_RULES.drawerPointsPerCorrectGuess
}

export function sortLeaderboard(
  players: readonly GamePlayerState[],
): GamePlayerState[] {
  return [...players]
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score
      }
      const nameDiff = a.username.localeCompare(b.username)
      if (nameDiff !== 0) {
        return nameDiff
      }
      return a.playerId.localeCompare(b.playerId)
    })
    .map((player) => ({ ...player }))
}

export function computeWinners(
  players: readonly GamePlayerState[],
): GamePlayerState[] {
  if (players.length === 0) {
    return []
  }
  const sorted = sortLeaderboard(players)
  const topScore = sorted[0].score
  return sorted.filter((player) => player.score === topScore)
}
