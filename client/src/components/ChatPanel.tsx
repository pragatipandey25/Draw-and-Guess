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
  isSpectator?: boolean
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
  isSpectator: boolean,
  phase: GamePhase,
  isDrawer: boolean,
  hasGuessedCorrectly: boolean,
): string | null {
  if (isSpectator) {
    return 'Spectators cannot guess.'
  }
  if (!currentPlayerId) {
    return 'Join the room to guess.'
  }
  if (phase === 'choosing_word') {
    return 'Waiting for word selection...'
  }
  if (phase === 'round_ended') {
    return 'Turn complete — next turn soon!'
  }
  if (phase === 'game_ended') {
    return 'Game finished — chat history preserved above.'
  }
  if (isDrawer) {
    return 'You are drawing — watch the guesses!'
  }
  if (hasGuessedCorrectly) {
    return 'Awesome! You guessed the word!'
  }
  return null
}

export function ChatPanel({
  roomCode,
  currentPlayerId,
  isSpectator = false,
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
      setChatError(null)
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

  const canSendChat = (Boolean(currentPlayerId) || isSpectator) && !disabled
  const guessStatusMessage = getGuessStatusMessage(
    currentPlayerId,
    isSpectator,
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
    <aside className="party-card flex h-[520px] flex-col p-4 lg:h-full lg:min-h-[540px]">
      <div className="mb-3 flex items-center justify-between gap-2 border-b-2 border-slate-100 pb-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-700">
          <MessageSquare className="h-4 w-4 text-sky-500" aria-hidden="true" />
          Chat &amp; Guesses
        </h2>
        {totalEligible > 0 && (phase === 'drawing' || phase === 'round_ended') && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-300"
            aria-label={`${correctCount} of ${totalEligible} players guessed correctly`}
          >
            <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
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
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MessageSquare className="mb-2 h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="text-xs font-bold text-slate-400">
              No messages or guesses yet!
            </p>
          </div>
        ) : (
          feedItems.map((item) => {
            if (item.kind === 'guess_correct') {
              const isOwn = Boolean(
                currentPlayerId && item.data.playerId === currentPlayerId,
              )
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-100 px-3 py-2 text-xs text-emerald-900 shadow-sm shadow-emerald-100"
                >
                  <div className="flex min-w-0 items-center gap-1.5 font-extrabold">
                    <Sparkles
                      className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {isOwn ? 'You' : item.data.username} guessed it!
                      {item.data.pointsAwarded !== undefined && (
                        <span className="ml-1.5 rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                          +{item.data.pointsAwarded}
                        </span>
                      )}
                    </span>
                  </div>
                  <time
                    dateTime={item.timestamp}
                    className="shrink-0 font-mono text-[10px] font-semibold text-emerald-700/80"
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
                  className="rounded-2xl border-2 border-amber-200 bg-amber-50 px-3 py-2 text-xs"
                >
                  <div className="mb-0.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-extrabold text-amber-900">
                        {item.data.username}
                        {isOwn && (
                          <span className="ml-1 font-bold text-amber-600">
                            (You)
                          </span>
                        )}
                      </span>
                      <span className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-amber-900">
                        Guess
                      </span>
                    </div>
                    <time
                      dateTime={item.timestamp}
                      className="shrink-0 font-mono text-[10px] text-amber-700/70"
                    >
                      {formatMessageTime(item.timestamp)}
                    </time>
                  </div>
                  <p className="break-words font-semibold text-slate-800">
                    {item.data.guess}
                  </p>
                </div>
              )
            }

            const isOwn = Boolean(
              currentPlayerId && item.data.playerId === currentPlayerId,
            )
            return (
              <div
                key={item.id}
                className={`rounded-2xl border-2 px-3 py-2 text-xs ${
                  isOwn
                    ? 'border-sky-200 bg-sky-50'
                    : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div className="mb-0.5 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`truncate font-extrabold ${
                        isOwn ? 'text-sky-700' : 'text-slate-700'
                      }`}
                    >
                      {item.data.username}
                      {isOwn && (
                        <span className="ml-1 font-bold text-sky-500">
                          (You)
                        </span>
                      )}
                    </span>
                    {item.data.isSpectator && (
                      <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-violet-700">
                        Spectator
                      </span>
                    )}
                  </div>
                  <time
                    dateTime={item.timestamp}
                    className="shrink-0 font-mono text-[10px] text-slate-400"
                  >
                    {formatMessageTime(item.timestamp)}
                  </time>
                </div>
                <p className="break-words font-medium text-slate-800">
                  {item.data.message}
                </p>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="mt-3 space-y-3 border-t-2 border-slate-100 pt-3">
        <div>
          <p className="mb-1.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
            <HelpCircle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            Guess the Word
          </p>
          {guessError && (
            <p role="alert" className="mb-1.5 text-[11px] font-bold text-rose-600">
              {guessError}
            </p>
          )}
          {guessStatusMessage ? (
            <p
              className={`rounded-2xl border-2 px-3 py-2 text-xs font-bold ${
                hasGuessedCorrectly
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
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
                placeholder="Type your guess..."
                aria-label="Word guess"
                autoComplete="off"
                onChange={(e) => {
                  setGuessInput(e.target.value)
                  if (guessError) setGuessError(null)
                }}
                className="min-w-0 flex-1 rounded-2xl border-2 border-amber-300 bg-amber-50/50 px-3 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-amber-400 focus:bg-white focus:ring-4 focus:ring-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={
                  !canSubmitGuess ||
                  isSubmittingGuess ||
                  guessInput.trim().length === 0
                }
                aria-label="Submit guess"
                className="btn-3d inline-flex h-9 shrink-0 items-center justify-center rounded-2xl border-b-3 border-amber-600 bg-amber-400 px-3.5 text-xs font-bold text-amber-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Guess
              </button>
            </form>
          )}
        </div>

        <div className="border-t-2 border-slate-100 pt-2.5">
          <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Room Chat
          </p>
          {chatError && (
            <p role="alert" className="mb-1.5 text-[11px] font-bold text-rose-600">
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
                currentPlayerId || isSpectator
                  ? 'Chat with players...'
                  : 'Join the room to chat'
              }
              aria-label="Chat message"
              onChange={(e) => {
                setChatInput(e.target.value)
                if (chatError) setChatError(null)
              }}
              className="min-w-0 flex-1 rounded-2xl border-2 border-slate-200 bg-sky-50/50 px-3 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSendChat || isSendingChat || chatInput.trim().length === 0}
              aria-label="Send message"
              className="btn-3d inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border-b-3 border-sky-700 bg-sky-500 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {chatInput.length >= MAX_CHAT_MESSAGE_LENGTH - 30 && (
            <p className="mt-1 text-right font-mono text-[10px] font-bold text-slate-400">
              {chatInput.length}/{MAX_CHAT_MESSAGE_LENGTH}
            </p>
          )}
        </div>
      </div>
    </aside>
  )
}
