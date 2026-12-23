import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Crown,
  Loader2,
  Play,
  RefreshCw,
  User,
} from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { JoinRoomForm } from '../components/JoinRoomForm.tsx'
import { PlayerList } from '../components/PlayerList.tsx'
import { RoomSettingsSummary } from '../components/RoomSettingsSummary.tsx'
import {
  normalizeRoomCodeInput,
  USERNAME_MAX_LENGTH,
} from '../constants/room.ts'
import {
  getRoomByCode,
  joinRoom,
  startRoom,
  updatePlayerReady,
} from '../services/room.service.ts'
import { getSocket } from '../services/socket.ts'
import type { Room, StoredPlayerSession } from '../types/index.ts'
import { getApiErrorMessage } from '../utils/errors.ts'
import {
  getRoomSession,
  getSavedUsername,
  saveRoomSession,
  saveUsername,
} from '../utils/storage.ts'

export function LobbyPage() {
  const navigate = useNavigate()
  const params = useParams<{ code: string }>()
  const roomCode = normalizeRoomCodeInput(params.code ?? '')
  const navigatingToGameRef = useRef(false)

  const [room, setRoom] = useState<Room | null>(null)
  const [session, setSession] = useState<StoredPlayerSession | null>(() =>
    roomCode ? getRoomSession(roomCode) : null,
  )
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(false)
  const [isTogglingReady, setIsTogglingReady] = useState(false)
  const [isJoiningInline, setIsJoiningInline] = useState(false)
  const [inlineUsername, setInlineUsername] = useState<string>(() =>
    getSavedUsername(),
  )
  const [copied, setCopied] = useState(false)

  const fetchRoom = useCallback(async () => {
    if (!roomCode) {
      setLoadError('Invalid room code.')
      setIsLoading(false)
      return
    }

    setLoadError(null)
    setIsLoading(true)
    try {
      const fetchedRoom = await getRoomByCode(roomCode)
      setRoom(fetchedRoom)
      setSession(getRoomSession(roomCode))
    } catch (error) {
      setRoom(null)
      setLoadError(
        getApiErrorMessage(error, 'Unable to load room details.'),
      )
    } finally {
      setIsLoading(false)
    }
  }, [roomCode])

  useEffect(() => {
    let cancelled = false

    const loadRoom = async () => {
      if (!roomCode) {
        if (!cancelled) {
          setLoadError('Invalid room code.')
          setIsLoading(false)
        }
        return
      }

      try {
        const fetchedRoom = await getRoomByCode(roomCode)
        if (!cancelled) {
          setLoadError(null)
          setRoom(fetchedRoom)
          setSession(getRoomSession(roomCode))
          if (fetchedRoom.status === 'started') {
            navigatingToGameRef.current = true
            navigate(`/room/${fetchedRoom.code}/game`, { replace: true })
          }
        }
      } catch (error) {
        if (!cancelled) {
          setRoom(null)
          setLoadError(
            getApiErrorMessage(error, 'Unable to load room details.'),
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadRoom()

    return () => {
      cancelled = true
    }
  }, [roomCode, navigate])

  useEffect(() => {
    if (!roomCode) {
      return
    }

    const socket = getSocket()

    const handleRoomUpdated = (updatedRoom: Room) => {
      if (updatedRoom.code !== roomCode) {
        return
      }
      setRoom(updatedRoom)
      if (updatedRoom.status === 'started') {
        navigatingToGameRef.current = true
        navigate(`/room/${updatedRoom.code}/game`)
      }
    }

    const handleGameStarted = (payload: { roomCode: string }) => {
      if (payload.roomCode !== roomCode) {
        return
      }
      navigatingToGameRef.current = true
      navigate(`/room/${roomCode}/game`)
    }

    const handleConnect = () => {
      socket.emit('room:subscribe', {
        code: roomCode,
        ...(session?.playerId ? { playerId: session.playerId } : {}),
      })
    }

    socket.on('connect', handleConnect)
    socket.on('room:updated', handleRoomUpdated)
    socket.on('game:started', handleGameStarted)

    if (!socket.connected) {
      socket.connect()
    } else {
      handleConnect()
    }

    return () => {
      socket.off('connect', handleConnect)
      socket.off('room:updated', handleRoomUpdated)
      socket.off('game:started', handleGameStarted)
      if (!navigatingToGameRef.current) {
        socket.emit('room:unsubscribe', roomCode)
      }
    }
  }, [roomCode, session?.playerId, navigate])

  const currentPlayer = room?.players.find(
    (p) => p.playerId === session?.playerId,
  )
  const isHost = Boolean(
    room && currentPlayer && room.hostPlayerId === currentPlayer.playerId,
  )
  const canStartGame = Boolean(
    isHost && room && room.status === 'waiting' && room.players.length >= 2,
  )
  const readyCount = room
    ? room.players.filter((player) => player.isReady).length
    : 0

  const handleCopyCode = async () => {
    if (!room) {
      return
    }
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setActionError('Could not copy room code automatically.')
    }
  }

  const handleToggleReady = async () => {
    if (!room || !currentPlayer) {
      return
    }

    setActionError(null)
    setIsTogglingReady(true)
    try {
      const updated = await updatePlayerReady(room.code, {
        playerId: currentPlayer.playerId,
        isReady: !currentPlayer.isReady,
      })
      setRoom(updated)
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Failed to update ready status.'),
      )
    } finally {
      setIsTogglingReady(false)
    }
  }

  const handleStartGame = async () => {
    if (!room || !currentPlayer) {
      return
    }

    setActionError(null)
    setIsStarting(true)
    try {
      const updated = await startRoom(room.code, currentPlayer.playerId)
      setRoom(updated)
      navigatingToGameRef.current = true
      navigate(`/room/${updated.code}/game`)
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Failed to start the game.'),
      )
    } finally {
      setIsStarting(false)
    }
  }

  const handleInlineJoin = async (code: string) => {
    setActionError(null)
    setIsJoiningInline(true)
    try {
      const result = await joinRoom({
        code,
        username: inlineUsername.trim(),
      })
      const nextSession: StoredPlayerSession = {
        playerId: result.player.playerId,
        username: result.player.username,
      }
      saveRoomSession(result.room.code, nextSession)
      setSession(nextSession)
      setRoom(result.room)
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Unable to join this room.'),
      )
    } finally {
      setIsJoiningInline(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>

          <button
            type="button"
            onClick={() => void fetchRoom()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        {isLoading && !room && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/70 py-16 text-slate-300">
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-indigo-400" />
            <p className="text-sm">Loading room lobby...</p>
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <Alert variant="error" message={loadError} />
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Return Home
            </Link>
          </div>
        )}

        {room && (
          <>
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Room Code
                  </span>
                  <div className="mt-1 flex items-center gap-3">
                    <h1 className="font-mono text-3xl font-bold tracking-[0.22em] text-white sm:text-4xl">
                      {room.code}
                    </h1>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      aria-label="Copy room code"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white"
                    >
                      {copied ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-emerald-400"
                            aria-hidden="true"
                          />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      room.status === 'started'
                        ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                    }`}
                  >
                    {room.status === 'started'
                      ? 'Game Started'
                      : room.status === 'finished'
                        ? 'Game Finished'
                        : 'Waiting for Players'}
                  </span>
                  {isHost && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                      You are the Host
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6">
                <RoomSettingsSummary
                  settings={room.settings}
                  playerCount={room.players.length}
                />
              </div>
            </section>

            {actionError && <Alert variant="error" message={actionError} />}

            {room.status === 'started' && (
              <Alert
                variant="success"
                message="The host has started the game. Redirecting to the game room..."
              />
            )}

            {room.status === 'finished' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
                <span>This game has already finished.</span>
                <Link
                  to={`/room/${room.code}/game`}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                >
                  View Final Leaderboard
                </Link>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl lg:col-span-2">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-white">
                    Players ({room.players.length}/{room.settings.maxPlayers})
                  </h2>
                  <span className="text-xs font-medium text-slate-400">
                    {readyCount} of {room.players.length} ready
                  </span>
                </div>

                <PlayerList
                  players={room.players}
                  hostPlayerId={room.hostPlayerId}
                  currentPlayerId={currentPlayer?.playerId}
                />
              </section>

              <aside className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
                <h2 className="mb-4 text-lg font-semibold text-white">
                  Lobby Actions
                </h2>

                {currentPlayer ? (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => void handleToggleReady()}
                      disabled={isTogglingReady || room.status !== 'waiting'}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        currentPlayer.isReady
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                      }`}
                    >
                      {isTogglingReady ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : currentPlayer.isReady ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Circle className="h-4 w-4" aria-hidden="true" />
                      )}
                      {currentPlayer.isReady
                        ? 'Ready — Click to Unready'
                        : 'Mark as Ready'}
                    </button>

                    {isHost ? (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => void handleStartGame()}
                          disabled={!canStartGame || isStarting}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isStarting ? (
                            <>
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                              Starting...
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4" aria-hidden="true" />
                              Start Game
                            </>
                          )}
                        </button>
                        {room.status === 'waiting' &&
                          room.players.length < 2 && (
                            <p className="text-center text-xs text-slate-400">
                              Waiting for at least 2 players to start.
                            </p>
                          )}
                      </div>
                    ) : (
                      room.status === 'waiting' && (
                        <Alert
                          variant="info"
                          message="Waiting for the host to start the game."
                        />
                      )
                    )}
                  </div>
                ) : room.status === 'waiting' ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-400">
                      Enter a username to join this lobby directly.
                    </p>
                    <label className="block">
                      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                        Username
                      </span>
                      <input
                        type="text"
                        value={inlineUsername}
                        maxLength={USERNAME_MAX_LENGTH}
                        placeholder="Enter your nickname"
                        onChange={(e) => {
                          setInlineUsername(e.target.value)
                          saveUsername(e.target.value)
                        }}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                      />
                    </label>
                    <JoinRoomForm
                      username={inlineUsername}
                      initialCode={room.code}
                      readOnlyCode
                      onSubmit={handleInlineJoin}
                      isSubmitting={isJoiningInline}
                    />
                  </div>
                ) : (
                  <Alert
                    variant="info"
                    message="This game has already started and cannot accept new players."
                  />
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
