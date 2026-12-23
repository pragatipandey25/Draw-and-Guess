import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  HelpCircle,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react'
import { MAX_CHAT_MESSAGE_LENGTH, MAX_GUESS_LENGTH } from '../constants/chat.ts'
import { getSocket } from '../services/socket.ts'
import type {
  ChatErrorPayload,
  ChatHistoryPayload,
  ChatMessage,
  GamePhase,
  GuessCorrectPayload,
  GuessErrorPayload,
  GuessHistoryEntry,
  GuessHistoryPayload,
  GuessMessage,
  GuessSubmitResult,
  SocketAck,
} from '../types/index.ts'

interface ChatPanelProps {
  roomCode: string
  currentPlayerId?: string
  phase: GamePhase
  isDrawer: boolean
  hasGuessedCorrectly: boolean
  correctCount: number
  totalEligible: number
  isSubscribed: boolean
  disabled?: boolean
}

type FeedItem =
  | { kind: 'chat'; id: string; timestamp: string; data: ChatMessage }
  | {
      kind: 'guess_incorrect'
      id: string
      timestamp: string
      data: Extract<GuessHistoryEntry, { type: 'incorrect' }>
    }
  | {
      kind: 'guess_correct'
      id: string
      timestamp: string
      data: Extract<GuessHistoryEntry, { type: 'correct' }> & {
        pointsAwarded?: number
      }
    }

function formatMessageTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getGuessStatusMessage(
  currentPlayerId: string | undefined,
  phase: GamePhase,
  isDrawer: boolean,
  hasGuessedCorrectly: boolean,
): string | null {
  if (!currentPlayerId) {
    return 'Join the room to guess.'
  }
  if (phase === 'choosing_word') {
    return 'Waiting for word selection...'
  }
  if (phase === 'round_ended') {
    return 'Round complete — next turn soon.'
  }
  if (phase === 'game_ended') {
    return 'Game finished.'
  }
  if (isDrawer) {
    return 'You are drawing — guessing disabled.'
  }
  if (hasGuessedCorrectly) {
    return 'You guessed the word correctly!'
  }
  return null
}

export function ChatPanel({
  roomCode,
  currentPlayerId,
  phase,
  isDrawer,
  hasGuessedCorrectly,
  correctCount,
  totalEligible,
  isSubscribed,
  disabled = false,
}: ChatPanelProps) {
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [guessEntries, setGuessEntries] = useState<
    Array<GuessHistoryEntry & { pointsAwarded?: number }>
  >([])
  const [chatInput, setChatInput] = useState('')
  const [guessInput, setGuessInput] = useState('')
  const [chatError, setChatError] = useState<string | null>(null)
  const [guessError, setGuessError] = useState<string | null>(null)
  const [isSendingChat, setIsSendingChat] = useState(false)
  const [isSubmittingGuess, setIsSubmittingGuess] = useState(false)

  const seenChatIdsRef = useRef<Set<string>>(new Set())
  const seenGuessIdsRef = useRef<Set<string>>(new Set())
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const feedItems = useMemo<FeedItem[]>(() => {
    const combined: FeedItem[] = []

    for (const msg of chatMessages) {
      combined.push({
        kind: 'chat',
        id: `chat-${msg.id}`,
        timestamp: msg.timestamp,
        data: msg,
      })
    }

    for (const entry of guessEntries) {
      if (entry.type === 'incorrect') {
        combined.push({
          kind: 'guess_incorrect',
          id: `guess-${entry.id}`,
          timestamp: entry.timestamp,
          data: entry,
        })
      } else {
        combined.push({
          kind: 'guess_correct',
          id: `guess-correct-${entry.id}`,
          timestamp: entry.timestamp,
          data: entry,
        })
      }
    }

    combined.sort((a, b) => {
      const diff = Date.parse(a.timestamp) - Date.parse(b.timestamp)
      return Number.isNaN(diff) ? 0 : diff
    })

    return combined
  }, [chatMessages, guessEntries])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [feedItems.length])

  useEffect(() => {
    if (!roomCode) {
      return
    }

    const socket = getSocket()

    const appendChatMessage = (entry: ChatMessage) => {
      if (entry.roomCode !== roomCode || seenChatIdsRef.current.has(entry.id)) {
        return
      }
      seenChatIdsRef.current.add(entry.id)
      setChatMessages((prev) => [...prev, entry])
    }

    const handleChatHistory = (payload: ChatHistoryPayload) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      const nextSeen = new Set<string>()
      const deduped: ChatMessage[] = []
      for (const entry of payload.messages) {
        if (!nextSeen.has(entry.id)) {
          nextSeen.add(entry.id)
          deduped.push(entry)
        }
      }
      seenChatIdsRef.current = nextSeen
      setChatMessages(deduped)
    }

    const handleChatError = (payload: ChatErrorPayload) => {
      setChatError(payload.message)
      setIsSendingChat(false)
    }

    const appendIncorrectGuess = (entry: GuessMessage) => {
      if (entry.roomCode !== roomCode || seenGuessIdsRef.current.has(entry.id)) {
        return
      }
      seenGuessIdsRef.current.add(entry.id)
      setGuessEntries((prev) => [...prev, { type: 'incorrect', ...entry }])
    }

    const appendCorrectGuess = (payload: GuessCorrectPayload) => {
      if (
        payload.roomCode !== roomCode ||
        seenGuessIdsRef.current.has(payload.id)
      ) {
        return
      }
      seenGuessIdsRef.current.add(payload.id)
      setGuessEntries((prev) => [
        ...prev,
        {
          type: 'correct',
          id: payload.id,
          roomCode: payload.roomCode,
          playerId: payload.playerId,
          username: payload.username,
          timestamp: payload.timestamp,
          pointsAwarded: payload.guesserPointsAwarded,
        },
      ])
    }

    const handleGuessHistory = (payload: GuessHistoryPayload) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      const nextSeen = new Set<string>()
      const deduped: GuessHistoryEntry[] = []
      for (const entry of payload.entries) {
        if (!nextSeen.has(entry.id)) {
          nextSeen.add(entry.id)
          deduped.push(entry)
        }
      }
      seenGuessIdsRef.current = nextSeen
      setGuessEntries(deduped)
      setGuessError(null)
    }

    const handleGuessError = (payload: GuessErrorPayload) => {
      setGuessError(payload.message)
      setIsSubmittingGuess(false)
    }

    const handleConnect = () => {
      setChatError(null)
      setGuessError(null)
    }

    socket.on('connect', handleConnect)
    socket.on('chat:message', appendChatMessage)
    socket.on('chat:history', handleChatHistory)
    socket.on('chat:error', handleChatError)
    socket.on('guess:message', appendIncorrectGuess)
    socket.on('guess:correct', appendCorrectGuess)
    socket.on('guess:history', handleGuessHistory)
    socket.on('guess:error', handleGuessError)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('chat:message', appendChatMessage)
      socket.off('chat:history', handleChatHistory)
      socket.off('chat:error', handleChatError)
      socket.off('guess:message', appendIncorrectGuess)
      socket.off('guess:correct', appendCorrectGuess)
      socket.off('guess:history', handleGuessHistory)
      socket.off('guess:error', handleGuessError)
    }
  }, [roomCode, currentPlayerId])

  useEffect(() => {
    if (!roomCode || !isSubscribed) {
      return
    }
    const socket = getSocket()
    if (socket.connected) {
      socket.emit('chat:sync', { roomCode })
      socket.emit('guess:sync', { roomCode })
    }
  }, [roomCode, isSubscribed])

  const canSendChat = Boolean(currentPlayerId) && !disabled
  const guessStatusMessage = getGuessStatusMessage(
    currentPlayerId,
    phase,
    isDrawer,
    hasGuessedCorrectly,
  )
  const canSubmitGuess = guessStatusMessage === null && !disabled

  const handleChatSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canSendChat || isSendingChat) {
      return
    }

    const trimmed = chatInput.trim()
    if (trimmed.length === 0) {
      setChatError('Message cannot be empty.')
      return
    }

    if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
      setChatError(`Message cannot exceed ${MAX_CHAT_MESSAGE_LENGTH} characters.`)
      return
    }

    setChatError(null)
    setIsSendingChat(true)

    const socket = getSocket()
    socket.emit(
      'chat:send',
      { roomCode, message: trimmed },
      (ack?: SocketAck<ChatMessage>) => {
        setIsSendingChat(false)
        if (!ack?.ok) {
          setChatError(ack?.message ?? 'Failed to send message.')
          return
        }
        setChatInput('')
        if (ack.data && !seenChatIdsRef.current.has(ack.data.id)) {
          seenChatIdsRef.current.add(ack.data.id)
          setChatMessages((prev) => [...prev, ack.data as ChatMessage])
        }
      },
    )
  }

  const handleGuessSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canSubmitGuess || isSubmittingGuess) {
      return
    }

    const trimmed = guessInput.trim()
    if (trimmed.length === 0) {
      setGuessError('Guess cannot be empty.')
      return
    }

    if (trimmed.length > MAX_GUESS_LENGTH) {
      setGuessError(`Guess cannot exceed ${MAX_GUESS_LENGTH} characters.`)
      return
    }

    setGuessError(null)
    setIsSubmittingGuess(true)

    const socket = getSocket()
    socket.emit(
      'guess:submit',
      { roomCode, guess: trimmed },
      (ack?: SocketAck<GuessSubmitResult>) => {
        setIsSubmittingGuess(false)
        if (!ack?.ok) {
          setGuessError(ack?.message ?? 'Failed to submit guess.')
          return
        }
        setGuessInput('')
        const result = ack.data
        if (!result) {
          return
        }
        if (
          result.outcome === 'incorrect' &&
          !seenGuessIdsRef.current.has(result.entry.id)
        ) {
          seenGuessIdsRef.current.add(result.entry.id)
          setGuessEntries((prev) => [
            ...prev,
            { type: 'incorrect', ...result.entry },
          ])
        } else if (
          result.outcome === 'correct' &&
          !seenGuessIdsRef.current.has(result.entry.id)
        ) {
          seenGuessIdsRef.current.add(result.entry.id)
          setGuessEntries((prev) => [
            ...prev,
            {
              type: 'correct',
              id: result.entry.id,
              roomCode: result.entry.roomCode,
              playerId: result.entry.playerId,
              username: result.entry.username,
              timestamp: result.entry.timestamp,
              pointsAwarded: result.entry.guesserPointsAwarded,
            },
          ])
        }
      },
    )
  }

  return (
    <aside className="flex h-[520px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl lg:h-full lg:min-h-[520px]">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-slate-300">
          <MessageSquare className="h-4 w-4 text-indigo-400" aria-hidden="true" />
          Chat &amp; Guesses
        </h2>
        {totalEligible > 0 && (phase === 'drawing' || phase === 'round_ended') && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30"
            aria-label={`${correctCount} of ${totalEligible} players guessed correctly`}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            {correctCount}/{totalEligible}
          </span>
        )}
      </div>

      <div
        className="flex-1 space-y-2 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label="Room chat and guesses"
      >
        {feedItems.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            No messages or guesses yet.
          </p>
        ) : (
          feedItems.map((item) => {
            if (item.kind === 'guess_correct') {
              const isOwn = Boolean(
                currentPlayerId && item.data.playerId === currentPlayerId,
              )
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200"
                >
                  <div className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <Sparkles
                      className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {isOwn ? 'You' : item.data.username} guessed the word!
                      {item.data.pointsAwarded !== undefined && (
                        <span className="ml-1.5 font-mono text-emerald-300">
                          +{item.data.pointsAwarded} pts
                        </span>
                      )}
                    </span>
                  </div>
                  <time
                    dateTime={item.timestamp}
                    className="shrink-0 font-mono text-[10px] text-emerald-300/70"
                  >
                    {formatMessageTime(item.timestamp)}
                  </time>
                </div>
              )
            }

            if (item.kind === 'guess_incorrect') {
              const isOwn = Boolean(
                currentPlayerId && item.data.playerId === currentPlayerId,
              )
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                >
                  <div className="mb-0.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-semibold text-amber-200">
                        {item.data.username}
                        {isOwn && (
                          <span className="ml-1 font-normal text-amber-300/80">
                            (You)
                          </span>
                        )}
                      </span>
                      <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300">
                        Guess
                      </span>
                    </div>
                    <time
                      dateTime={item.timestamp}
                      className="shrink-0 font-mono text-[10px] text-amber-200/60"
                    >
                      {formatMessageTime(item.timestamp)}
                    </time>
                  </div>
                  <p className="break-words text-slate-100">{item.data.guess}</p>
                </div>
              )
            }

            const isOwn = Boolean(
              currentPlayerId && item.data.playerId === currentPlayerId,
            )
            return (
              <div
                key={item.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isOwn
                    ? 'border-indigo-500/35 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="mb-0.5 flex items-center justify-between gap-2">
                  <span
                    className={`truncate font-semibold ${
                      isOwn ? 'text-indigo-300' : 'text-slate-200'
                    }`}
                  >
                    {item.data.username}
                    {isOwn && (
                      <span className="ml-1 font-normal text-indigo-400/80">
                        (You)
                      </span>
                    )}
                  </span>
                  <time
                    dateTime={item.timestamp}
                    className="shrink-0 font-mono text-[10px] text-slate-500"
                  >
                    {formatMessageTime(item.timestamp)}
                  </time>
                </div>
                <p className="break-words text-slate-100">{item.data.message}</p>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
        <div>
          <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
            <HelpCircle className="h-3 w-3" aria-hidden="true" />
            Guess the Word
          </p>
          {guessError && (
            <p role="alert" className="mb-1.5 text-[11px] font-medium text-rose-400">
              {guessError}
            </p>
          )}
          {guessStatusMessage ? (
            <p
              className={`rounded-xl border px-3 py-2 text-xs ${
                hasGuessedCorrectly
                  ? 'border-emerald-500/35 bg-emerald-500/10 font-medium text-emerald-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              {guessStatusMessage}
            </p>
          ) : (
            <form onSubmit={handleGuessSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={guessInput}
                maxLength={MAX_GUESS_LENGTH}
                disabled={!canSubmitGuess || isSubmittingGuess}
                placeholder="Enter your guess..."
                aria-label="Word guess"
                autoComplete="off"
                onChange={(e) => {
                  setGuessInput(e.target.value)
                  if (guessError) setGuessError(null)
                }}
                className="min-w-0 flex-1 rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none transition focus:border-amber-400 focus:ring-1 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={
                  !canSubmitGuess ||
                  isSubmittingGuess ||
                  guessInput.trim().length === 0
                }
                aria-label="Submit guess"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 px-3 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Guess
              </button>
            </form>
          )}
        </div>

        <div className="border-t border-slate-800/80 pt-2.5">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Room Chat
          </p>
          {chatError && (
            <p role="alert" className="mb-1.5 text-[11px] font-medium text-rose-400">
              {chatError}
            </p>
          )}

          <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              maxLength={MAX_CHAT_MESSAGE_LENGTH}
              disabled={!canSendChat || isSendingChat}
              placeholder={
                currentPlayerId
                  ? 'Type a chat message...'
                  : 'Join the room to chat'
              }
              aria-label="Chat message"
              onChange={(e) => {
                setChatInput(e.target.value)
                if (chatError) setChatError(null)
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSendChat || isSendingChat || chatInput.trim().length === 0}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {chatInput.length >= MAX_CHAT_MESSAGE_LENGTH - 30 && (
            <p className="mt-1 text-right font-mono text-[10px] text-slate-400">
              {chatInput.length}/{MAX_CHAT_MESSAGE_LENGTH}
            </p>
          )}
        </div>
      </div>
    </aside>
  )
}
