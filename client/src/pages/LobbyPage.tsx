import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Crown,
  Eye,
  Loader2,
  Play,
  RefreshCw,
  User,
  Users,
} from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { BrandLogo } from '../components/BrandLogo.tsx'
import { HomeDoodleWallpaper } from '../components/HomeDoodleWallpaper.tsx'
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
  getSavedAvatar,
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

  const sessionPlayerId = session?.playerId
  const sessionIsSpectator = Boolean(session?.isSpectator)
  const sessionUsername = session?.username
  const sessionAvatarColor = session?.avatar?.color
  const sessionAvatarEyes = session?.avatar?.eyes
  const sessionAvatarMouth = session?.avatar?.mouth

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
      if (sessionIsSpectator && sessionUsername) {
        const hasAvatar =
          sessionAvatarColor !== undefined &&
          sessionAvatarEyes !== undefined &&
          sessionAvatarMouth !== undefined
        socket.emit('room:subscribe', {
          code: roomCode,
          spectator: true,
          username: sessionUsername,
          ...(hasAvatar
            ? {
                avatar: {
                  color: sessionAvatarColor,
                  eyes: sessionAvatarEyes,
                  mouth: sessionAvatarMouth,
                },
              }
            : {}),
        })
        return
      }
      socket.emit('room:subscribe', {
        code: roomCode,
        ...(sessionPlayerId ? { playerId: sessionPlayerId } : {}),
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
  }, [
    roomCode,
    sessionPlayerId,
    sessionIsSpectator,
    sessionUsername,
    sessionAvatarColor,
    sessionAvatarEyes,
    sessionAvatarMouth,
    navigate,
  ])

  const isSpectator = Boolean(session?.isSpectator)
  const currentPlayer = !isSpectator
    ? room?.players.find((p) => p.playerId === session?.playerId)
    : undefined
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
      const avatar = getSavedAvatar()
      const result = await joinRoom({
        code,
        username: inlineUsername.trim(),
        avatar,
      })
      const nextSession: StoredPlayerSession = {
        playerId: result.player.playerId,
        username: result.player.username,
        avatar: result.player.avatar ?? avatar,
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
    <div className="home-hero-bg relative min-h-screen overflow-x-clip text-slate-800">
      <HomeDoodleWallpaper />
      <main className="relative z-10 min-h-screen px-4 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-5xl space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="btn-3d party-pill inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-700 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>
              <div className="hidden rounded-2xl bg-white/95 px-3 py-1.5 shadow-[0_3px_0_0_rgba(30,64,175,0.18)] ring-2 ring-white sm:block">
                <BrandLogo size="sm" />
              </div>
            </div>

          <button
            type="button"
            onClick={() => void fetchRoom()}
            disabled={isLoading}
            className="btn-3d party-pill inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2 text-sm font-bold text-slate-700 hover:text-slate-900 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 text-sky-500 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        {isLoading && !room && (
          <div className="party-card flex flex-col items-center justify-center py-16 text-slate-600">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-sky-500" />
            <p className="font-display text-base font-semibold">
              Loading room lobby...
            </p>
          </div>
        )}

        {!isLoading && loadError && (
          <div className="party-card space-y-4 p-6">
            <Alert variant="error" message={loadError} />
            <Link
              to="/"
              className="btn-3d inline-flex items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-sm font-bold text-white"
            >
              Return Home
            </Link>
          </div>
        )}

        {room && (
          <>
            <section className="party-card overflow-hidden">
              <div className="bg-gradient-to-r from-sky-100 via-violet-100 to-rose-100 px-6 py-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-widest text-violet-700">
                      Share This Room Code
                    </span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                      <h1 className="rounded-2xl border-2 border-white bg-white/95 px-4 py-1.5 font-mono text-3xl font-bold tracking-[0.24em] text-slate-800 shadow-sm sm:text-4xl">
                        {room.code}
                      </h1>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode()}
                        aria-label="Copy room code"
                        className={`btn-3d inline-flex items-center gap-1.5 rounded-2xl border-b-4 px-4 py-2.5 text-sm font-bold text-white shadow-sm ${
                          copied
                            ? 'border-emerald-700 bg-gradient-to-b from-lime-400 via-emerald-500 to-green-600'
                            : 'border-violet-800 bg-gradient-to-b from-violet-400 to-violet-600'
                        }`}
                      >
                        {copied ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            Copy Code
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold ring-2 ${
                        room.status === 'started'
                          ? 'bg-emerald-100 text-emerald-800 ring-emerald-300'
                          : room.status === 'finished'
                            ? 'bg-violet-100 text-violet-800 ring-violet-300'
                            : 'bg-amber-100 text-amber-800 ring-amber-300'
                      }`}
                    >
                      {room.status === 'started'
                        ? 'Game Started'
                        : room.status === 'finished'
                          ? 'Game Finished'
                          : 'Waiting for Players'}
                    </span>
                    {isHost && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold text-amber-950 ring-2 ring-white">
                        <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                        You are the Host
                      </span>
                    )}
                    {isSpectator && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-200 px-3.5 py-1.5 text-xs font-extrabold text-violet-950 ring-2 ring-white">
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Spectating
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6">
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
              <div className="party-card flex flex-wrap items-center justify-between gap-3 border-violet-300 bg-violet-50 px-5 py-4 text-sm font-bold text-violet-900">
                <span>This game has already finished!</span>
                <Link
                  to={`/room/${room.code}/game`}
                  className="btn-3d rounded-2xl border-b-4 border-violet-700 bg-violet-500 px-4 py-2 text-xs font-bold text-white"
                >
                  View Final Leaderboard
                </Link>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="party-card p-6 lg:col-span-2">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-slate-800">
                    <Users className="h-5 w-5 text-sky-500" aria-hidden="true" />
                    Players ({room.players.length}/{room.settings.maxPlayers})
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                    {readyCount} of {room.players.length} ready
                  </span>
                </div>

                <PlayerList
                  players={room.players}
                  hostPlayerId={room.hostPlayerId}
                  currentPlayerId={currentPlayer?.playerId}
                />
              </section>

              <aside className="party-card p-6">
                <h2 className="mb-4 text-xl font-bold text-slate-800">
                  Lobby Controls
                </h2>

                {isSpectator ? (
                  <div className="space-y-3 rounded-2xl border-2 border-violet-200 bg-violet-50 p-4 text-sm font-semibold text-violet-900">
                    <div className="flex items-center gap-2 font-extrabold text-violet-800">
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Spectator Mode
                    </div>
                    <p className="text-xs leading-relaxed text-violet-800/90">
                      You are watching as <strong>{session?.username}</strong>.
                      You won&apos;t occupy a player slot and will move into the
                      game screen automatically when the host starts.
                    </p>
                  </div>
                ) : currentPlayer ? (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => void handleToggleReady()}
                      disabled={isTogglingReady || room.status !== 'waiting'}
                      className={`btn-3d flex w-full items-center justify-center gap-2 rounded-2xl border-b-[4px] px-4 py-3 text-sm font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60 ${
                        currentPlayer.isReady
                          ? 'border-emerald-700 bg-gradient-to-b from-lime-400 via-emerald-500 to-green-600 text-white'
                          : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isTogglingReady ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : currentPlayer.isReady ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Circle className="h-5 w-5" aria-hidden="true" />
                      )}
                      {currentPlayer.isReady
                        ? 'Ready! Click to Unready'
                        : 'Mark as Ready'}
                    </button>

                    {isHost ? (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => void handleStartGame()}
                          disabled={!canStartGame || isStarting}
                          className="btn-3d flex w-full items-center justify-center gap-2 rounded-2xl border-b-[4px] border-blue-800 bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-sky-200 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isStarting ? (
                            <>
                              <Loader2
                                className="h-5 w-5 animate-spin"
                                aria-hidden="true"
                              />
                              Starting...
                            </>
                          ) : (
                            <>
                              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                              Start Game
                            </>
                          )}
                        </button>
                        {room.status === 'waiting' &&
                          room.players.length < 2 && (
                            <p className="rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                              Waiting for at least 2 players to start!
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
                    <p className="text-xs font-semibold text-slate-600">
                      Enter a nickname to join this lobby directly!
                    </p>
                    <label className="block">
                      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        <User className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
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
                        className="w-full rounded-2xl border-2 border-violet-200 bg-violet-50/50 px-3.5 py-2.5 text-sm font-bold text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100"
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
    </div>
  )
}
