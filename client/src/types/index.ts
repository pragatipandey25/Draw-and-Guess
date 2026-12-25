export type DatabaseStatus =
  | 'disconnected'
  | 'connected'
  | 'connecting'
  | 'disconnecting'

export interface HealthResponse {
  status: 'ok'
  timestamp: string
  database: DatabaseStatus
}

export type RoomStatus = 'waiting' | 'started' | 'finished'

export type GameLanguage = 'english' | 'hindi' | 'spanish' | 'french' | 'german'

export interface AvatarConfig {
  color: number
  eyes: number
  mouth: number
}

export interface RoomPlayer {
  playerId: string
  username: string
  avatar?: AvatarConfig
  isReady: boolean
  score: number
  joinedAt: string
}

export interface RoomSettings {
  isPrivate: boolean
  maxPlayers: number
  rounds: number
  drawTime: number
  wordCount: number
  progressiveHints?: boolean
  language?: GameLanguage
}

export interface Room {
  code: string
  hostPlayerId: string
  players: RoomPlayer[]
  settings: RoomSettings
  status: RoomStatus
  createdAt: string
  updatedAt: string
}

export interface CreateRoomPayload {
  username: string
  settings: RoomSettings
  avatar?: AvatarConfig
}

export interface JoinRoomPayload {
  code: string
  username: string
  playerId?: string
  avatar?: AvatarConfig
}

export interface RoomSessionResponse {
  room: Room
  player: RoomPlayer
}

export interface RoomResponse {
  room: Room
}

export interface UpdateReadyPayload {
  playerId: string
  isReady: boolean
}

export interface StoredPlayerSession {
  playerId: string
  username: string
  avatar?: AvatarConfig
  isSpectator?: boolean
  spectatorId?: string
}

export interface ApiErrorResponse {
  message: string
  code?: string
}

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

export interface GameState {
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
  progressiveHints?: boolean
  language?: GameLanguage
  spectatorCount?: number
  players: GamePlayerState[]
  lastRevealedWord: string | null
  lastRoundEndReason: RoundEndReason | null
  lastCorrectGuessers: TurnCorrectGuesserSummary[]
  lastTurnPointsAwarded: TurnPlayerPointsSummary[]
  winners: GamePlayerState[]
  startedAt: string
  finishedAt: string | null
}

export interface GameStateResponse {
  game: GameState | null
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

export type DrawTool = 'pencil' | 'eraser'

export interface DrawPoint {
  x: number
  y: number
}

export interface DrawStroke {
  from: DrawPoint
  to: DrawPoint
  color: string
  size: number
  tool: DrawTool
  strokeId?: string
}

export interface DrawStrokePayload {
  roomCode: string
  stroke: DrawStroke
}

export interface DrawClearedPayload {
  roomCode: string
}

export interface DrawStatePayload {
  roomCode: string
  strokes: DrawStroke[]
  canUndo?: boolean
}

export interface DrawErrorPayload {
  message: string
  code?: string
}

export interface ChatMessage {
  id: string
  roomCode: string
  playerId: string
  username: string
  message: string
  timestamp: string
  isSpectator?: boolean
}

export interface ChatHistoryPayload {
  roomCode: string
  messages: ChatMessage[]
}

export interface ChatErrorPayload {
  message: string
  code?: string
}

export interface GuessMessage {
  id: string
  roomCode: string
  playerId: string
  username: string
  guess: string
  timestamp: string
}

export interface GuessCorrectPayload {
  id: string
  roomCode: string
  playerId: string
  username: string
  timestamp: string
  correctCount: number
  totalEligible: number
  guesserPointsAwarded: number
  drawerPointsAwarded: number
}

export type GuessHistoryEntry =
  | {
      type: 'incorrect'
      id: string
      roomCode: string
      playerId: string
      username: string
      guess: string
      timestamp: string
    }
  | {
      type: 'correct'
      id: string
      roomCode: string
      playerId: string
      username: string
      timestamp: string
    }

export interface GuessHistoryPayload {
  roomCode: string
  round: number
  turnNumber: number
  entries: GuessHistoryEntry[]
  correctPlayerIds: string[]
  correctCount: number
  totalEligible: number
}

export interface GuessErrorPayload {
  message: string
  code?: string
}

export type GuessSubmitResult =
  | {
      outcome: 'incorrect'
      entry: GuessMessage
    }
  | {
      outcome: 'correct'
      entry: GuessCorrectPayload
      scoreUpdate: ScoreUpdatedPayload
      allGuessed: boolean
    }
