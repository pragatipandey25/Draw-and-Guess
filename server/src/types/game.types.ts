import type { SupportedLanguage } from '../data/wordBanks'
import type { AvatarConfig } from '../models/room.model'

export type GamePhase =
  | 'choosing_word'
  | 'drawing'
  | 'round_ended'
  | 'game_ended'

export type RoundEndReason =
  | 'timeout'
  | 'drawer_disconnected'
  | 'all_guessed'

export interface GamePlayerState {
  playerId: string
  username: string
  avatar?: AvatarConfig
  score: number
  isHost: boolean
  connected: boolean
}

export interface TurnCorrectGuesserSummary {
  playerId: string
  username: string
  pointsAwarded: number
  guessedAt: string
}

export interface TurnPlayerPointsSummary {
  playerId: string
  username: string
  pointsAwarded: number
  totalScore: number
}

export interface ScoreUpdatedPayload {
  roomCode: string
  round: number
  guesserId: string
  guesserUsername: string
  guesserPointsAwarded: number
  drawerId: string
  drawerUsername: string
  drawerPointsAwarded: number
  remainingSeconds: number
  players: GamePlayerState[]
}

export interface PublicGameState {
  roomCode: string
  phase: GamePhase
  round: number
  totalRounds: number
  turnNumber: number
  totalTurnsInRound: number
  currentDrawerId: string | null
  currentDrawerUsername: string | null
  wordLength: number | null
  wordHint: string | null
  correctGuesserIds: string[]
  correctGuessCount: number
  totalEligibleGuessers: number
  timeRemaining: number
  totalTime: number
  drawTime: number
  wordCount: number
  progressiveHints: boolean
  language: SupportedLanguage
  spectatorCount: number
  players: GamePlayerState[]
  lastRevealedWord: string | null
  lastRoundEndReason: RoundEndReason | null
  lastCorrectGuessers: TurnCorrectGuesserSummary[]
  lastTurnPointsAwarded: TurnPlayerPointsSummary[]
  winners: GamePlayerState[]
  startedAt: string
  finishedAt: string | null
}

export interface TurnStartedPayload {
  roomCode: string
  round: number
  totalRounds: number
  turnNumber: number
  totalTurnsInRound: number
  drawerId: string
  drawerUsername: string
  phase: 'choosing_word'
  timeRemaining: number
  totalTime: number
  players: GamePlayerState[]
}

export interface WordOptionsPayload {
  roomCode: string
  round: number
  options: string[]
  timeRemaining: number
  totalTime: number
}

export interface WordSelectedPayload {
  roomCode: string
  round: number
  drawerId: string
  drawerUsername: string
  wordLength: number
  wordHint: string
  /** Sent privately ONLY to the authenticated current drawer's socket(s). Never broadcast to other players. */
  word?: string
  timeRemaining: number
  totalTime: number
}

export interface TimerUpdatePayload {
  roomCode: string
  phase: GamePhase
  timeRemaining: number
  totalTime: number
}

export interface HintUpdatedPayload {
  roomCode: string
  round: number
  wordLength: number
  wordHint: string
  hintsRevealed: number
}

export interface RoundEndedPayload {
  roomCode: string
  round: number
  totalRounds: number
  drawerId: string
  drawerUsername: string
  word: string
  reason: RoundEndReason
  isGameOver: boolean
  nextTransitionSeconds: number
  players: GamePlayerState[]
  correctGuessers: TurnCorrectGuesserSummary[]
  turnPointsAwarded: TurnPlayerPointsSummary[]
}

export interface GameEndedPayload {
  roomCode: string
  totalRounds: number
  players: GamePlayerState[]
  winners: GamePlayerState[]
  finishedAt: string
}

export interface GameErrorPayload {
  message: string
  code?: string
}

export interface SocketAck<T = undefined> {
  ok: boolean
  data?: T
  message?: string
  code?: string
}
