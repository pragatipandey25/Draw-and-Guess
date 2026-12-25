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
