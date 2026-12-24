import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Brush,
  Clock,
  Flag,
  Loader2,
  Trophy,
} from 'lucide-react'
import { Alert } from '../components/Alert.tsx'
import { ChatPanel } from '../components/ChatPanel.tsx'
import { DrawingCanvas } from '../components/DrawingCanvas.tsx'
import { GameScoreboard } from '../components/GameScoreboard.tsx'
import { WordChoicePanel } from '../components/WordChoicePanel.tsx'
import { normalizeRoomCodeInput } from '../constants/room.ts'
import { getGameState, getRoomByCode } from '../services/room.service.ts'
import { getSocket } from '../services/socket.ts'
import type {
  GameEndedPayload,
  GameErrorPayload,
  GameState,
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
  const currentPlayerId = session?.playerId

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

    const subscribe = () => {
      setIsSubscribed(false)
      socket.emit(
        'room:subscribe',
        {
          code: roomCode,
          ...(currentPlayerId ? { playerId: currentPlayerId } : {}),
        },
        (ack?: SocketAck<{ roomCode: string; bound: boolean }>) => {
          if (ack?.ok && ack.data?.bound) {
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
      if (pendingWordRef.current && payload.drawerId === currentPlayerId) {
        setDrawerWord(pendingWordRef.current)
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
      socket.off('connect', subscribe)
      socket.off('disconnect', handleDisconnect)
      socket.off('game:started', handleGameStarted)
      socket.off('game:state', handleGameState)
      socket.off('turn:started', handleTurnStarted)
      socket.off('word:options', handleWordOptions)
      socket.off('word:selected', handleWordSelected)
      socket.off('timer:update', handleTimerUpdate)
      socket.off('score:updated', handleScoreUpdated)
      socket.off('round:ended', handleRoundEnded)
      socket.off('game:ended', handleGameEnded)
      socket.off('game:error', handleGameError)
      socket.emit('room:unsubscribe', roomCode)
    }
  }, [roomCode, currentPlayerId])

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
    game && currentPlayerId && game.currentDrawerId === currentPlayerId,
  )
  const isGameEnded = game?.phase === 'game_ended'
  const timerPercent =
    game && game.totalTime > 0
      ? Math.max(0, Math.min(100, (game.timeRemaining / game.totalTime) * 100))
      : 0

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-7xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
            {roomCode && (
              <span className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 font-mono text-xs font-semibold tracking-[0.2em] text-slate-300">
                {roomCode}
              </span>
            )}
          </div>

          {game && (
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-slate-200 ring-1 ring-slate-800">
                <Flag className="h-3.5 w-3.5 text-indigo-400" />
                {isGameEnded
                  ? `${game.totalRounds} ${game.totalRounds === 1 ? 'Round' : 'Rounds'} Completed`
                  : `Round ${game.round} / ${game.totalRounds}`}
              </span>
              {!isGameEnded && (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-slate-200 ring-1 ring-slate-800">
                    <Brush className="h-3.5 w-3.5 text-emerald-400" />
                    {game.currentDrawerUsername
                      ? `Drawer: ${game.currentDrawerUsername}`
                      : 'Game finished'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono font-semibold ring-1 ${
                      game.timeRemaining <= 5
                        ? 'bg-rose-500/15 text-rose-300 ring-rose-500/40'
                        : 'bg-slate-900 text-amber-300 ring-slate-800'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {game.timeRemaining}s
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {isLoading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/70 py-20 text-slate-300">
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-indigo-400" />
            <p className="text-sm">Loading game session...</p>
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <Alert variant="error" message={loadError} />
            <div className="flex gap-3">
              {roomCode && (
                <Link
                  to={`/room/${roomCode}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
                >
                  Go to Lobby
                </Link>
              )}
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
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
              <div className="overflow-hidden rounded-full bg-slate-800/80">
                <div
                  className={`h-1.5 transition-all duration-500 ${
                    game.phase === 'choosing_word'
                      ? 'bg-amber-400'
                      : game.timeRemaining <= 5
                        ? 'bg-rose-500'
                        : 'bg-indigo-500'
                  }`}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              {!isGameEnded && (
                <aside
                  key="scoreboard"
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl lg:col-span-3 xl:col-span-2"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                      Scoreboard
                    </h2>
                    <span className="text-xs text-slate-400">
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
                    ? 'flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl sm:p-8 lg:col-span-8'
                    : 'flex min-h-[460px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl lg:col-span-6 xl:col-span-7'
                }
              >
                {!isGameEnded && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                        {game.phase === 'choosing_word'
                          ? 'Selecting Word'
                          : game.phase === 'drawing'
                            ? 'Active Turn'
                            : roundSummary?.isGameOver
                              ? 'Final Turn Complete'
                              : `Turn ${game.turnNumber}/${game.totalTurnsInRound} Complete`}
                      </p>
                      {game.phase === 'drawing' && (
                        <div className="mt-1">
                          {isDrawer && drawerWord ? (
                            <p className="text-lg font-bold capitalize text-emerald-300">
                              Your word: {drawerWord}
                            </p>
                          ) : (
                            <p className="font-mono text-xl font-bold tracking-[0.2em] text-white">
                              {game.wordHint ?? ''}
                              {game.wordLength !== null && (
                                <span className="ml-3 font-sans text-xs font-medium tracking-normal text-slate-400">
                                  ({game.wordLength} chars)
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      )}
                      {game.phase === 'choosing_word' && (
                        <p className="mt-1 text-base font-semibold text-white">
                          {isDrawer
                            ? 'Pick your secret word'
                            : `${game.currentDrawerUsername ?? 'Drawer'} is choosing a word...`}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={
                    isGameEnded
                      ? 'flex flex-1 flex-col items-center'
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
                    <div className="space-y-3 text-center">
                      <Loader2
                        className="mx-auto h-8 w-8 animate-spin text-indigo-400"
                        aria-hidden="true"
                      />
                      <h2 className="text-xl font-semibold text-white">
                        Waiting for {game.currentDrawerUsername ?? 'the drawer'}
                      </h2>
                      <p className="max-w-sm text-sm text-slate-400">
                        The drawer is selecting a secret word. Get ready for the
                        turn to begin.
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
                        <p className="text-sm font-medium text-amber-300">
                          {formatRoundEndReason(
                            roundSummary?.reason ?? game.lastRoundEndReason,
                          )}
                        </p>
                        <h2 className="text-2xl font-bold text-white">
                          The word was{' '}
                          <span className="capitalize text-emerald-300">
                            {roundSummary?.word ?? game.lastRevealedWord ?? '—'}
                          </span>
                        </h2>

                        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-left">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                            Correct Guessers ({correctGuessers.length})
                          </p>
                          {correctGuessers.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Nobody guessed the word this turn.
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {correctGuessers.map((entry) => (
                                <li
                                  key={entry.playerId}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="font-medium text-slate-200">
                                    {entry.username}
                                  </span>
                                  <span className="font-mono font-semibold text-emerald-300">
                                    +{entry.pointsAwarded} pts
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {turnPoints.length > 0 && (
                          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-left">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                              Turn Points &amp; Totals
                            </p>
                            <ul className="space-y-1.5">
                              {turnPoints.map((entry) => (
                                <li
                                  key={entry.playerId}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="font-medium text-slate-200">
                                    {entry.username}
                                  </span>
                                  <span className="flex items-center gap-3 font-mono">
                                    <span
                                      className={
                                        entry.pointsAwarded > 0
                                          ? 'font-semibold text-emerald-300'
                                          : 'text-slate-500'
                                      }
                                    >
                                      +{entry.pointsAwarded}
                                    </span>
                                    <span className="w-16 text-right font-semibold text-white">
                                      {entry.totalScore} pts
                                    </span>
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <p className="text-sm text-slate-400">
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
                      <div className="w-full max-w-2xl space-y-6">
                        <div className="flex flex-col items-center text-center">
                          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
                            <Trophy className="h-7 w-7" aria-hidden="true" />
                          </div>
                          <h1 className="text-3xl font-bold tracking-tight text-white">
                            Game Completed!
                          </h1>
                          <p className="mt-1 text-sm text-slate-400">
                            All {totalRounds}{' '}
                            {totalRounds === 1 ? 'round' : 'rounds'} finished.
                          </p>
                        </div>

                        {winners.length > 0 && (
                          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-center">
                            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">
                              {winners.length === 1 ? 'Winner' : 'Tie for 1st Place'}
                            </p>
                            <p className="mt-1 text-xl font-bold text-white sm:text-2xl">
                              {winnerNames}
                            </p>
                            <p className="mt-1 font-mono text-base font-bold text-emerald-300">
                              {winners[0].score} pts
                            </p>
                          </div>
                        )}

                        <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:p-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Final Leaderboard
                            </h2>
                            <span className="text-xs text-slate-500">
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

                        <div className="flex justify-center">
                          <Link
                            to="/"
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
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
                className={isGameEnded ? 'lg:col-span-4' : 'lg:col-span-3'}
              >
                <ChatPanel
                  roomCode={roomCode}
                  currentPlayerId={currentPlayerId}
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
  )
}
