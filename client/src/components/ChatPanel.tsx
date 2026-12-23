import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { MAX_CHAT_MESSAGE_LENGTH } from '../constants/chat.ts'
import { getSocket } from '../services/socket.ts'
import type {
  ChatErrorPayload,
  ChatHistoryPayload,
  ChatMessage,
  SocketAck,
} from '../types/index.ts'

interface ChatPanelProps {
  roomCode: string
  currentPlayerId?: string
  disabled?: boolean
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

export function ChatPanel({
  roomCode,
  currentPlayerId,
  disabled = false,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)

  const seenIdsRef = useRef<Set<string>>(new Set())
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  useEffect(() => {
    if (!roomCode) {
      return
    }

    const socket = getSocket()

    const appendMessage = (entry: ChatMessage) => {
      if (entry.roomCode !== roomCode || seenIdsRef.current.has(entry.id)) {
        return
      }
      seenIdsRef.current.add(entry.id)
      setMessages((prev) => [...prev, entry])
    }

    const handleHistory = (payload: ChatHistoryPayload) => {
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
      seenIdsRef.current = nextSeen
      setMessages(deduped)
    }

    const handleChatError = (payload: ChatErrorPayload) => {
      setError(payload.message)
      setIsSending(false)
    }

    const handleConnect = () => {
      setError(null)
    }

    socket.on('connect', handleConnect)
    socket.on('chat:message', appendMessage)
    socket.on('chat:history', handleHistory)
    socket.on('chat:error', handleChatError)

    if (socket.connected && currentPlayerId) {
      socket.emit('chat:sync', { roomCode })
    }

    return () => {
      socket.off('connect', handleConnect)
      socket.off('chat:message', appendMessage)
      socket.off('chat:history', handleHistory)
      socket.off('chat:error', handleChatError)
    }
  }, [roomCode, currentPlayerId])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!currentPlayerId || disabled || isSending) {
      return
    }

    const trimmed = input.trim()
    if (trimmed.length === 0) {
      setError('Message cannot be empty.')
      return
    }

    if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
      setError(`Message cannot exceed ${MAX_CHAT_MESSAGE_LENGTH} characters.`)
      return
    }

    setError(null)
    setIsSending(true)

    const socket = getSocket()
    socket.emit(
      'chat:send',
      { roomCode, message: trimmed },
      (ack?: SocketAck<ChatMessage>) => {
        setIsSending(false)
        if (!ack?.ok) {
          setError(ack?.message ?? 'Failed to send message.')
          return
        }
        setInput('')
        if (ack.data && !seenIdsRef.current.has(ack.data.id)) {
          seenIdsRef.current.add(ack.data.id)
          setMessages((prev) => [...prev, ack.data as ChatMessage])
        }
      },
    )
  }

  const canSend = Boolean(currentPlayerId) && !disabled

  return (
    <aside className="flex h-[460px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl lg:h-full lg:min-h-[460px]">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-slate-300">
          <MessageSquare className="h-4 w-4 text-indigo-400" aria-hidden="true" />
          Chat
        </h2>
        <span className="text-[11px] text-slate-400">
          {messages.length} msg{messages.length === 1 ? '' : 's'}
        </span>
      </div>

      <div
        className="flex-1 space-y-2.5 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label="Room chat messages"
      >
        {messages.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            No messages yet. Say hello to the room!
          </p>
        ) : (
          messages.map((entry) => {
            const isOwn = Boolean(
              currentPlayerId && entry.playerId === currentPlayerId,
            )

            return (
              <div
                key={entry.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isOwn
                    ? 'border-indigo-500/35 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span
                    className={`truncate font-semibold ${
                      isOwn ? 'text-indigo-300' : 'text-slate-200'
                    }`}
                  >
                    {entry.username}
                    {isOwn && (
                      <span className="ml-1 font-normal text-indigo-400/80">
                        (You)
                      </span>
                    )}
                  </span>
                  <time
                    dateTime={entry.timestamp}
                    className="shrink-0 font-mono text-[10px] text-slate-500"
                  >
                    {formatMessageTime(entry.timestamp)}
                  </time>
                </div>
                <p className="break-words text-slate-100">{entry.message}</p>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="mt-3 border-t border-slate-800 pt-3">
        {error && (
          <p role="alert" className="mb-2 text-[11px] font-medium text-rose-400">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            maxLength={MAX_CHAT_MESSAGE_LENGTH}
            disabled={!canSend || isSending}
            placeholder={
              currentPlayerId
                ? 'Type a message...'
                : 'Join the room to chat'
            }
            aria-label="Chat message"
            onChange={(e) => {
              setInput(e.target.value)
              if (error) setError(null)
            }}
            className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!canSend || isSending || input.trim().length === 0}
            aria-label="Send message"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {input.length >= MAX_CHAT_MESSAGE_LENGTH - 30 && (
          <p className="mt-1 text-right font-mono text-[10px] text-slate-400">
            {input.length}/{MAX_CHAT_MESSAGE_LENGTH}
          </p>
        )}
      </div>
    </aside>
  )
}
