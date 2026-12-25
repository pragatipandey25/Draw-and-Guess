import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Brush,
  Clock,
  Eye,
  Flag,
  Languages,
  Loader2,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { BrandLogo } from '../components/BrandLogo.tsx'
import { ChatPanel } from '../components/ChatPanel.tsx'
import { ConfettiBurst } from '../components/ConfettiBurst.tsx'
import { DrawingCanvas } from '../components/DrawingCanvas.tsx'
import { GameScoreboard } from '../components/GameScoreboard.tsx'
import { HomeDoodleWallpaper } from '../components/HomeDoodleWallpaper.tsx'
import { WordChoicePanel } from '../components/WordChoicePanel.tsx'
import { getLanguageLabel, normalizeRoomCodeInput } from '../constants/room.ts'
import { getGameState, getRoomByCode } from '../services/room.service.ts'
import { getSocket } from '../services/socket.ts'
import type {
  GameEndedPayload,
  GameErrorPayload,
  GameState,
  HintUpdatedPayload,
  RoundEndedPayload,
  RoundEndReason,
  ScoreUpdatedPayload,
  SocketAck,
  TimerUpdatePayload,
  TurnStartedPayload,
  WordOptionsPayload,
  WordSelectedPayload,
} from '../types/index.ts'
import { getApiErrorMessage } from '../utils/errors.ts'
import { getRoomSession } from '../utils/storage.ts'

function formatRoundEndReason(reason: RoundEndReason | null): string {
  switch (reason) {
    case 'drawer_disconnected':
      return 'The drawer disconnected.'
    case 'all_guessed':
      return 'Everyone guessed the word!'
    case 'timeout':
    default:
      return "Time's up!"
  }
}

export function GamePage() {
  const params = useParams<{ code: string }>()
  const roomCode = normalizeRoomCodeInput(params.code ?? '')
  const session = roomCode ? getRoomSession(roomCode) : null
  const isSpectator = Boolean(session?.isSpectator)
  const currentPlayerId = !isSpectator && session?.playerId ? session.playerId : undefined
  const sessionUsername = session?.username
  const avatarColor = session?.avatar?.color
  const avatarEyes = session?.avatar?.eyes
  const avatarMouth = session?.avatar?.mouth

  const [game, setGame] = useState<GameState | null>(null)
  const [wordOptions, setWordOptions] = useState<string[]>([])
  const [drawerWord, setDrawerWord] = useState<string | null>(null)
  const [roundSummary, setRoundSummary] = useState<RoundEndedPayload | null>(
    null,
  )
  const [gameSummary, setGameSummary] = useState<GameEndedPayload | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isSelectingWord, setIsSelectingWord] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)

  const pendingWordRef = useRef<string | null>(null)
  const gameEndedRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    const loadInitialState = async () => {
      if (!roomCode) {
        if (!cancelled) {
          setLoadError('Invalid room code.')
          setIsLoading(false)
        }
        return
      }

      try {
        const room = await getRoomByCode(roomCode)
        const state = await getGameState(roomCode)
        if (!cancelled) {
          if (state) {
            setGame(state)
            setLoadError(null)
          } else if (room.status === 'finished') {
            const persistedPlayers = [...room.players]
              .sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score
                const nameDiff = a.username.localeCompare(b.username)
                if (nameDiff !== 0) return nameDiff
                return a.playerId.localeCompare(b.playerId)
              })
              .map((player) => ({
                playerId: player.playerId,
                username: player.username,
                ...(player.avatar ? { avatar: player.avatar } : {}),
                score: player.score,
                isHost: player.playerId === room.hostPlayerId,
                connected: false,
              }))
            const topScore = persistedPlayers[0]?.score ?? 0
            const winners = persistedPlayers.filter(
              (player) => player.score === topScore,
            )
            setGame({
              roomCode: room.code,
              phase: 'game_ended',
              round: room.settings.rounds,
              totalRounds: room.settings.rounds,
              turnNumber: persistedPlayers.length,
              totalTurnsInRound: persistedPlayers.length,
              currentDrawerId: null,
              currentDrawerUsername: null,
              wordLength: null,
              wordHint: null,
              correctGuesserIds: [],
              correctGuessCount: 0,
              totalEligibleGuessers: 0,
              timeRemaining: 0,
              totalTime: 0,
              drawTime: room.settings.drawTime,
              wordCount: room.settings.wordCount,
              progressiveHints: Boolean(room.settings.progressiveHints),
              language: room.settings.language ?? 'english',
              spectatorCount: 0,
              players: persistedPlayers,
              lastRevealedWord: null,
              lastRoundEndReason: null,
              lastCorrectGuessers: [],
              lastTurnPointsAwarded: [],
              winners,
              startedAt: room.createdAt,
              finishedAt: room.updatedAt,
            })
            setGameSummary({
              roomCode: room.code,
              totalRounds: room.settings.rounds,
              players: persistedPlayers,
              winners,
              finishedAt: room.updatedAt,
            })
            setLoadError(null)
          } else {
            setGame(null)
            setLoadError('This room has not started a game yet.')
          }
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(error, 'Failed to load game state.'),
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadInitialState()

    return () => {
      cancelled = true
    }
  }, [roomCode])

  useEffect(() => {
    if (!roomCode) {
      return
    }

    const socket = getSocket()
    let active = true

    const subscribe = () => {
      if (!active) return
      setIsSubscribed(false)
      const hasAvatar =
        avatarColor !== undefined &&
        avatarEyes !== undefined &&
        avatarMouth !== undefined
      const subscribePayload = isSpectator && sessionUsername
        ? {
            code: roomCode,
            spectator: true,
            username: sessionUsername,
            ...(hasAvatar
              ? {
                  avatar: {
                    color: avatarColor,
                    eyes: avatarEyes,
                    mouth: avatarMouth,
                  },
                }
              : {}),
          }
        : {
            code: roomCode,
            ...(currentPlayerId ? { playerId: currentPlayerId } : {}),
          }
      socket.emit(
        'room:subscribe',
        subscribePayload,
        (ack?: SocketAck<{ roomCode: string; bound: boolean }>) => {
          if (active && ack?.ok && ack.data?.bound) {
            setIsSubscribed(true)
          }
        },
      )
    }

    const handleDisconnect = () => {
      setIsSubscribed(false)
    }

    const handleGameStarted = (state: GameState) => {
      if (state.roomCode !== roomCode) return
      gameEndedRef.current = false
      setGame(state)
      setLoadError(null)
      setGameSummary(null)
      setRoundSummary(null)
    }

    const handleGameState = (state: GameState) => {
      if (state.roomCode !== roomCode) return
      setLoadError(null)
      if (state.phase === 'game_ended') {
        gameEndedRef.current = true
        setWordOptions([])
        setDrawerWord(null)
        pendingWordRef.current = null
        setIsSelectingWord(false)
        setGame(state)
        setGameSummary((prev) =>
          prev ?? {
            roomCode: state.roomCode,
            totalRounds: state.totalRounds,
            players: state.players,
            winners: state.winners,
            finishedAt: state.finishedAt ?? new Date().toISOString(),
          },
        )
        return
      }
      if (gameEndedRef.current) {
        return
      }
      setGame(state)
      if (state.phase !== 'choosing_word') {
        setWordOptions([])
      }
    }

    const handleTurnStarted = (payload: TurnStartedPayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setRoundSummary(null)
      setDrawerWord(null)
      pendingWordRef.current = null
      setActionError(null)
      setIsSelectingWord(false)
      setWordOptions([])
      setGame((prev) => {
        if (!prev || prev.phase === 'game_ended') {
          return prev
        }
        return {
          ...prev,
          phase: payload.phase,
          round: payload.round,
          totalRounds: payload.totalRounds,
          turnNumber: payload.turnNumber,
          totalTurnsInRound: payload.totalTurnsInRound,
          currentDrawerId: payload.drawerId,
          currentDrawerUsername: payload.drawerUsername,
          wordLength: null,
          wordHint: null,
          correctGuesserIds: [],
          correctGuessCount: 0,
          timeRemaining: payload.timeRemaining,
          totalTime: payload.totalTime,
          players: payload.players,
        }
      })
    }

    const handleWordOptions = (payload: WordOptionsPayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setWordOptions(payload.options)
      setGame((prev) => {
        if (!prev || prev.phase === 'game_ended') {
          return prev
        }
        return {
          ...prev,
          phase: 'choosing_word',
          timeRemaining: payload.timeRemaining,
          totalTime: payload.totalTime,
        }
      })
    }

    const handleWordSelected = (payload: WordSelectedPayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setWordOptions([])
      setIsSelectingWord(false)
      if (payload.drawerId === currentPlayerId) {
        if (typeof payload.word === 'string' && payload.word.trim().length > 0) {
          setDrawerWord(payload.word)
          pendingWordRef.current = null
        } else if (pendingWordRef.current) {
          setDrawerWord(pendingWordRef.current)
        }
      }
      setGame((prev) => {
        if (!prev || prev.phase === 'game_ended') {
          return prev
        }
        return {
          ...prev,
          phase: 'drawing',
          wordLength: payload.wordLength,
          wordHint: payload.wordHint,
          timeRemaining: payload.timeRemaining,
          totalTime: payload.totalTime,
        }
      })
    }

    const handleTimerUpdate = (payload: TimerUpdatePayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setGame((prev) => {
        if (!prev || prev.phase === 'game_ended') {
          return prev
        }
        return {
          ...prev,
          phase: payload.phase,
          timeRemaining: payload.timeRemaining,
          totalTime: payload.totalTime,
        }
      })
    }

    const handleHintUpdated = (payload: HintUpdatedPayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setGame((prev) => {
        if (!prev || prev.phase !== 'drawing') {
          return prev
        }
        return {
          ...prev,
          wordLength: payload.wordLength,
          wordHint: payload.wordHint,
        }
      })
    }

    const handleScoreUpdated = (payload: ScoreUpdatedPayload) => {
      if (payload.roomCode !== roomCode) return
      setGame((prev) =>
        prev
          ? {
              ...prev,
              players: payload.players,
            }
          : prev,
      )
    }

    const handleRoundEnded = (payload: RoundEndedPayload) => {
      if (payload.roomCode !== roomCode || gameEndedRef.current) return
      setWordOptions([])
      setDrawerWord(null)
      pendingWordRef.current = null
      setIsSelectingWord(false)
      setGame((prev) => {
        if (!prev || prev.phase === 'game_ended') {
          return prev
        }
        return {
          ...prev,
          phase: 'round_ended',
          players: payload.players,
          lastRevealedWord: payload.word,
          lastRoundEndReason: payload.reason,
          lastCorrectGuessers: payload.correctGuessers,
          lastTurnPointsAwarded: payload.turnPointsAwarded,
        }
      })
      setRoundSummary((prev) =>
        prev?.isGameOver && !payload.isGameOver ? prev : payload,
      )
    }

    const handleGameEnded = (payload: GameEndedPayload) => {
      if (payload.roomCode !== roomCode) return
      gameEndedRef.current = true
      setGameSummary((prev) => prev ?? payload)
      setWordOptions([])
      setDrawerWord(null)
      pendingWordRef.current = null
      setIsSelectingWord(false)
      setGame((prev) =>
        prev
          ? {
              ...prev,
              phase: 'game_ended',
              currentDrawerId: null,
              currentDrawerUsername: null,
              players: payload.players,
              winners: payload.winners,
              finishedAt: payload.finishedAt,
              timeRemaining: 0,
              totalTime: 0,
            }
          : prev,
      )
    }

    const handleGameError = (payload: GameErrorPayload) => {
      setActionError(payload.message)
      setIsSelectingWord(false)
    }

    socket.on('connect', subscribe)
    socket.on('disconnect', handleDisconnect)
    socket.on('game:started', handleGameStarted)
    socket.on('game:state', handleGameState)
    socket.on('turn:started', handleTurnStarted)
    socket.on('word:options', handleWordOptions)
    socket.on('word:selected', handleWordSelected)
    socket.on('timer:update', handleTimerUpdate)
    socket.on('hint:updated', handleHintUpdated)
    socket.on('score:updated', handleScoreUpdated)
    socket.on('round:ended', handleRoundEnded)
    socket.on('game:ended', handleGameEnded)
    socket.on('game:error', handleGameError)

    if (!socket.connected) {
      socket.connect()
    } else {
      subscribe()
    }

    return () => {
      active = false
      socket.off('connect', subscribe)
      socket.off('disconnect', handleDisconnect)
      socket.off('game:started', handleGameStarted)
      socket.off('game:state', handleGameState)
      socket.off('turn:started', handleTurnStarted)
      socket.off('word:options', handleWordOptions)
      socket.off('word:selected', handleWordSelected)
      socket.off('timer:update', handleTimerUpdate)
      socket.off('hint:updated', handleHintUpdated)
      socket.off('score:updated', handleScoreUpdated)
      socket.off('round:ended', handleRoundEnded)
      socket.off('game:ended', handleGameEnded)
      socket.off('game:error', handleGameError)
      socket.emit('room:unsubscribe', roomCode)
    }
  }, [
    roomCode,
    currentPlayerId,
    isSpectator,
    sessionUsername,
    avatarColor,
    avatarEyes,
    avatarMouth,
  ])

  const handleSelectWord = (word: string) => {
    if (!roomCode || isSelectingWord) return
    setActionError(null)
    setIsSelectingWord(true)
    pendingWordRef.current = word

    const socket = getSocket()
    socket.emit(
      'word:select',
      { roomCode, word },
      (response?: SocketAck) => {
        if (!response?.ok) {
          pendingWordRef.current = null
          setIsSelectingWord(false)
          if (response?.message) {
            setActionError(response.message)
          }
          return
        }
        setDrawerWord(word)
        setWordOptions([])
        setIsSelectingWord(false)
      },
    )
  }

  const isDrawer = Boolean(
    !isSpectator &&
      game &&
      currentPlayerId &&
      game.currentDrawerId === currentPlayerId,
  )
  const isGameEnded = game?.phase === 'game_ended'
  const timerPercent =
    game && game.totalTime > 0
      ? Math.max(0, Math.min(100, (game.timeRemaining / game.totalTime) * 100))
      : 0

  return (
    <div className="home-hero-bg relative min-h-screen overflow-x-clip text-slate-800">
      <HomeDoodleWallpaper />
      <main className="relative z-10 min-h-screen px-3 py-3 sm:px-5 sm:py-4 lg:px-6">
        <div className="mx-auto w-full max-w-[1440px] space-y-3.5">
        <header className="party-card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-5">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="btn-3d inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-sky-50 hover:text-sky-700 sm:px-3 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
            <div className="hidden sm:block">
              <BrandLogo size="sm" />
            </div>
            {roomCode && (
              <span className="rounded-xl bg-sky-100 px-2.5 py-1 font-mono text-xs font-extrabold tracking-[0.16em] text-sky-900 ring-2 ring-sky-200 sm:px-3 sm:py-1.5 sm:tracking-[0.2em]">
                {roomCode}
              </span>
            )}
          </div>

          {game && (
            <div className="flex w-full flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold sm:w-auto sm:justify-end sm:gap-2.5 sm:text-xs">
              {isSpectator && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-200 px-2.5 py-1 text-violet-950 ring-2 ring-violet-300 sm:px-3 sm:py-1.5">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Spectating
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-indigo-900 ring-2 ring-indigo-200 sm:px-3 sm:py-1.5">
                <Languages className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                {getLanguageLabel(game.language)}
              </span>
              {(game.spectatorCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-purple-900 ring-2 ring-purple-200 sm:px-3 sm:py-1.5">
                  <Eye className="h-3.5 w-3.5 text-purple-600" aria-hidden="true" />
                  {game.spectatorCount}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-amber-900 ring-2 ring-amber-200 sm:gap-1.5 sm:px-3 sm:py-1.5">
                <Flag className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                {isGameEnded
                  ? `${game.totalRounds} ${game.totalRounds === 1 ? 'Round' : 'Rounds'} Completed`
                  : `Round ${game.round} / ${game.totalRounds}`}
              </span>
              {!isGameEnded && (
                <>
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-violet-900 ring-2 ring-violet-200 sm:gap-1.5 sm:px-3 sm:py-1.5">
                    <Brush
                      className="h-3.5 w-3.5 shrink-0 text-violet-600"
                      aria-hidden="true"
                    />
                    <span className="max-w-[115px] truncate sm:max-w-none">
                      {game.currentDrawerUsername
                        ? `Drawer: ${game.currentDrawerUsername}`
                        : 'Game finished'}
                    </span>
                  </span>
                  <span
                    className={`inline-flex min-w-[60px] shrink-0 items-center justify-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-extrabold ring-2 transition-colors sm:min-w-[68px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm ${
                      game.timeRemaining <= 5
                        ? 'animate-pulse bg-rose-500 text-white ring-rose-300'
                        : 'bg-emerald-100 text-emerald-900 ring-emerald-200'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {game.timeRemaining}s
                  </span>
                </>
              )}
            </div>
          )}
        </header>

        {isLoading && (
          <div className="party-card flex flex-col items-center justify-center py-20 text-slate-600">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-500 ring-2 ring-sky-200">
              <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
            </div>
            <p className="font-display text-lg font-bold text-slate-700">
              Loading game session...
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              Setting up the easel and pencils
            </p>
          </div>
        )}

        {!isLoading && loadError && (
          <div className="party-card mx-auto max-w-xl space-y-4 p-6">
            <Alert variant="error" message={loadError} />
            <div className="flex flex-wrap gap-3">
              {roomCode && (
                <Link
                  to={`/room/${roomCode}`}
                  className="btn-3d inline-flex items-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Go to Lobby
                </Link>
              )}
              <Link
                to="/"
                className="btn-3d inline-flex items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-400"
              >
                Back to Home
              </Link>
            </div>
          </div>
        )}

        {!isLoading && !loadError && game && (
          <>
            {actionError && <Alert variant="error" message={actionError} />}

            {!isGameEnded && (
              <div className="h-3 overflow-hidden rounded-full border-2 border-white/80 bg-white/30 shadow-inner backdrop-blur-xs">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    game.phase === 'choosing_word'
                      ? 'bg-gradient-to-r from-amber-300 to-yellow-400'
                      : game.timeRemaining <= 5
                        ? 'bg-gradient-to-r from-rose-500 to-orange-400'
                        : 'bg-gradient-to-r from-lime-400 via-amber-300 to-rose-400'
                  }`}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            )}

            <div
              className={
                isGameEnded
                  ? 'grid gap-4 lg:grid-cols-12 lg:gap-5'
                  : 'grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_295px] lg:gap-5 xl:grid-cols-[276px_minmax(0,1fr)_320px]'
              }
            >
              {!isGameEnded && (
                <aside key="scoreboard" className="party-card p-3.5 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-700">
                      <Users
                        className="h-4 w-4 text-violet-500"
                        aria-hidden="true"
                      />
                      Players
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                      Turn {game.turnNumber}/{game.totalTurnsInRound}
                    </span>
                  </div>
                  <GameScoreboard
                    players={game.players}
                    currentDrawerId={game.currentDrawerId}
                    currentPlayerId={currentPlayerId}
                  />
                </aside>
              )}

              <section
                key="main-panel"
                className={
                  isGameEnded
                    ? 'party-card relative flex flex-col overflow-hidden p-6 sm:p-8 lg:col-span-8'
                    : 'party-card flex min-h-[460px] flex-col p-3.5 sm:p-4'
                }
              >
                {isGameEnded && <ConfettiBurst />}

                {!isGameEnded && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-sky-100 bg-gradient-to-r from-sky-50 via-white to-violet-50 px-3.5 py-2.5 sm:px-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 ring-1 ring-slate-200">
                        {game.phase === 'choosing_word'
                          ? 'Selecting Word'
                          : game.phase === 'drawing'
                            ? isDrawer
                              ? 'Your Turn to Draw'
                              : 'Guess the Word'
                            : roundSummary?.isGameOver
                              ? 'Final Turn Complete'
                              : `Turn ${game.turnNumber}/${game.totalTurnsInRound} Complete`}
                      </span>

                      {game.phase === 'drawing' && (
                        <div className="flex flex-wrap items-center gap-2">
                          {isDrawer && drawerWord ? (
                            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-3 py-1 font-display text-base font-bold capitalize text-emerald-900 ring-2 ring-emerald-200 sm:text-lg">
                              Your word: {drawerWord}
                            </span>
                          ) : (
                            <div className="flex max-w-full flex-wrap items-center gap-2">
                              <span
                                className={`max-w-full overflow-x-auto whitespace-nowrap rounded-xl bg-white px-3 py-1 text-sm font-extrabold text-slate-900 shadow-xs ring-2 ring-sky-200 sm:text-lg ${
                                  game.language === 'hindi'
                                    ? 'font-sans tracking-wide'
                                    : 'font-mono tracking-[0.14em] sm:tracking-[0.2em]'
                                }`}
                                aria-label="Word hint"
                              >
                                {game.wordHint ?? ''}
                              </span>
                              {game.wordLength !== null && (
                                <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900 ring-1 ring-amber-200">
                                  {game.wordLength} chars
                                </span>
                              )}
                              {game.progressiveHints && (
                                <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-extrabold text-violet-800 ring-1 ring-violet-200">
                                  Hints On
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {game.phase === 'choosing_word' && (
                        <p className="font-display text-base font-bold text-slate-800">
                          {isDrawer
                            ? 'Pick your secret word!'
                            : `${game.currentDrawerUsername ?? 'Drawer'} is choosing a word...`}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={
                    isGameEnded
                      ? 'relative z-10 flex flex-1 flex-col items-center'
                      : 'flex flex-1 flex-col items-center justify-center'
                  }
                >
                  {game.phase === 'choosing_word' && isDrawer && (
                    <WordChoicePanel
                      options={wordOptions}
                      timeRemaining={game.timeRemaining}
                      isSelecting={isSelectingWord}
                      onSelect={handleSelectWord}
                    />
                  )}

                  {game.phase === 'choosing_word' && !isDrawer && (
                    <div className="max-w-sm space-y-4 rounded-3xl border-2 border-dashed border-violet-200 bg-violet-50/60 px-8 py-10 text-center">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-400 to-sky-400 text-white shadow-lg shadow-violet-200">
                        <Loader2
                          className="h-8 w-8 animate-spin"
                          aria-hidden="true"
                        />
                      </div>
                      <h2 className="font-display text-2xl font-bold text-slate-800">
                        Waiting for {game.currentDrawerUsername ?? 'the drawer'}
                      </h2>
                      <p className="text-sm font-semibold text-slate-600">
                        The drawer is picking a secret word. Get your fingers
                        ready to guess!
                      </p>
                    </div>
                  )}

                  {game.phase === 'drawing' && (
                    <DrawingCanvas
                      roomCode={roomCode}
                      canDraw={isDrawer && game.phase === 'drawing'}
                      drawerUsername={game.currentDrawerUsername}
                      turnKey={`${game.round}-${game.turnNumber}-${game.currentDrawerId ?? ''}`}
                      isSubscribed={isSubscribed}
                    />
                  )}

                  {game.phase === 'round_ended' && (() => {
                    const correctGuessers =
                      roundSummary?.correctGuessers ??
                      game.lastCorrectGuessers ??
                      []
                    const turnPoints =
                      roundSummary?.turnPointsAwarded ??
                      game.lastTurnPointsAwarded ??
                      []

                    return (
                      <div className="w-full max-w-lg space-y-4 text-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-900 ring-2 ring-amber-200">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatRoundEndReason(
                            roundSummary?.reason ?? game.lastRoundEndReason,
                          )}
                        </span>
                        <h2 className="font-display text-2xl font-bold text-slate-800 sm:text-3xl">
                          The word was{' '}
                          <span className="mt-1 inline-block rounded-2xl bg-emerald-100 px-3.5 py-1 capitalize text-emerald-800 ring-2 ring-emerald-200">
                            {roundSummary?.word ?? game.lastRevealedWord ?? '—'}
                          </span>
                        </h2>

                        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-4 text-left">
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                            <Sparkles
                              className="h-3.5 w-3.5 text-emerald-600"
                              aria-hidden="true"
                            />
                            Correct Guessers ({correctGuessers.length})
                          </p>
                          {correctGuessers.length === 0 ? (
                            <p className="text-xs font-semibold text-slate-500">
                              Nobody guessed the word this turn.
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {correctGuessers.map((entry) => (
                                <li
                                  key={entry.playerId}
                                  className="flex items-center justify-between rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-emerald-200/80"
                                >
                                  <span className="font-bold text-slate-800">
                                    {entry.username}
                                  </span>
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono font-bold text-emerald-800">
                                    +{entry.pointsAwarded} pts
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {turnPoints.length > 0 && (
                          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-left">
                            <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                              Turn Points &amp; Totals
                            </p>
                            <ul className="space-y-1.5">
                              {turnPoints.map((entry) => (
                                <li
                                  key={entry.playerId}
                                  className="flex items-center justify-between rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-slate-200/80"
                                >
                                  <span className="font-bold text-slate-800">
                                    {entry.username}
                                  </span>
                                  <span className="flex items-center gap-3 font-mono">
                                    <span
                                      className={
                                        entry.pointsAwarded > 0
                                          ? 'font-bold text-emerald-600'
                                          : 'text-slate-400'
                                      }
                                    >
                                      +{entry.pointsAwarded}
                                    </span>
                                    <span className="w-16 text-right font-extrabold text-slate-800">
                                      {entry.totalScore} pts
                                    </span>
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <p className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-4 py-1.5 text-xs font-extrabold text-sky-900 ring-1 ring-sky-200">
                          {roundSummary?.isGameOver
                            ? 'Preparing final results...'
                            : `Starting next turn in ${roundSummary?.nextTransitionSeconds ?? 4}s...`}
                        </p>
                      </div>
                    )
                  })()}

                  {game.phase === 'game_ended' && (() => {
                    const winners =
                      gameSummary?.winners ?? game.winners ?? []
                    const totalRounds =
                      gameSummary?.totalRounds ?? game.totalRounds
                    const finalPlayers = gameSummary?.players ?? game.players
                    const winnerNames = winners
                      .map((w) => w.username)
                      .join(' & ')

                    return (
                      <div className="w-full max-w-2xl space-y-5">
                        <div className="flex flex-col items-center text-center">
                          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-300 via-yellow-300 to-orange-300 text-amber-950 shadow-lg shadow-amber-200 ring-4 ring-white">
                            <Trophy className="h-8 w-8" aria-hidden="true" />
                          </div>
                          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-800 sm:text-4xl">
                            Game Completed!
                          </h1>
                          <p className="mt-1 text-sm font-bold text-slate-500">
                            All {totalRounds}{' '}
                            {totalRounds === 1 ? 'round' : 'rounds'} finished.
                          </p>
                        </div>

                        {winners.length > 0 && (
                          <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 px-5 py-5 text-center shadow-sm shadow-amber-100">
                            <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/80 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              {winners.length === 1
                                ? 'Winner'
                                : 'Tie for 1st Place'}
                            </p>
                            <p className="mt-2 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                              {winnerNames}
                            </p>
                            <span className="mt-2 inline-flex items-center rounded-full bg-emerald-100 px-4 py-1 font-mono text-base font-extrabold text-emerald-900 ring-2 ring-emerald-200">
                              {winners[0].score} pts
                            </span>
                          </div>
                        )}

                        <div className="rounded-3xl border-2 border-slate-200 bg-slate-50/80 p-4 sm:p-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                              Final Leaderboard
                            </h2>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                              {finalPlayers.length}{' '}
                              {finalPlayers.length === 1 ? 'player' : 'players'}
                            </span>
                          </div>
                          <GameScoreboard
                            players={finalPlayers}
                            currentDrawerId={null}
                            currentPlayerId={currentPlayerId}
                            highlightWinners
                            isGameEnded
                          />
                        </div>

                        <div className="flex justify-center pt-1">
                          <Link
                            to="/"
                            className="btn-3d inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-7 py-3 text-sm font-bold text-white shadow-md shadow-sky-200 hover:bg-sky-400"
                          >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Back to Home
                          </Link>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </section>

              <div
                key="chat-panel"
                className={isGameEnded ? 'lg:col-span-4' : 'min-w-0'}
              >
                <ChatPanel
                  roomCode={roomCode}
                  currentPlayerId={currentPlayerId}
                  isSpectator={isSpectator}
                  phase={game.phase}
                  isDrawer={isDrawer}
                  hasGuessedCorrectly={Boolean(
                    currentPlayerId &&
                      game.correctGuesserIds?.includes(currentPlayerId),
                  )}
                  correctCount={game.correctGuessCount ?? 0}
                  totalEligible={game.totalEligibleGuessers ?? 0}
                  isSubscribed={isSubscribed}
                  disabled={game.phase === 'game_ended'}
                />
              </div>
            </div>
          </>
        )}
        </div>
      </main>
    </div>
  )
}
