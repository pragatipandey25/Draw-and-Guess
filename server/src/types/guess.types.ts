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
      allGuessed: boolean
    }
