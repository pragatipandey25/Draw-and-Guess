import crypto from 'crypto'
import mongoose from 'mongoose'
import { getIO } from '../config/socket'
import {
  buildHintSchedule,
  getRevealableIndices,
  getWordDisplayLength,
  maskWord,
  pickWordOptions,
} from '../data/words'
import {
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  type SupportedLanguage,
} from '../data/wordBanks'
import { RoomModel } from '../models/room.model'
import type {
  GameEndedPayload,
  GamePhase,
  GamePlayerState,
  HintUpdatedPayload,
  PublicGameState,
  RoundEndedPayload,
  RoundEndReason,
  ScoreUpdatedPayload,
  TimerUpdatePayload,
  TurnCorrectGuesserSummary,
  TurnPlayerPointsSummary,
  TurnStartedPayload,
  WordOptionsPayload,
  WordSelectedPayload,
} from '../types/game.types'
import { AppError } from '../utils/appError'
import { logger } from '../utils/logger'
import { validateRoomCode } from '../utils/validation'
import type {
  GuessHistoryPayload,
  GuessSubmitResult,
} from '../types/guess.types'
import {
  clearAllChatHistories,
  clearAllChatRateLimits,
  deleteChatHistory,
} from './chat.service'
import {
  canUndoCanvas,
  clearAllCanvases,
  clearAllRateLimits,
  clearCanvas,
  deleteCanvas,
  getCanvasState,
} from './drawing.service'
import {
  clearAllGuessHistories,
  clearAllGuessRateLimits,
  clearGuessHistory,
  getGuessHistory,
  normalizeGuessForComparison,
  recordCorrectGuessNotice,
  recordIncorrectGuess,
} from './guess.service'
import type { SerializedRoom } from './room.service'
import {
  calculateDrawerPointsPerGuess,
  calculateGuesserPoints,
  computeWinners,
  sortLeaderboard,
} from './scoring.service'
import {
  getPlayerSocketIds,
  getRoomSpectatorCount,
  isPlayerSocketConnected,
} from './socketRegistry.service'

export const GAME_TIMINGS = {
  wordChoiceSeconds: 15,
  roundTransitionSeconds: 4,
  drawerDisconnectGraceSeconds: 10,
} as const

interface InternalGameState {
  roomCode: string
  hostPlayerId: string
  phase: GamePhase
  round: number
  totalRounds: number
  turnOrder: string[]
  turnIndex: number
  drawTime: number
  wordCount: number
  progressiveHints: boolean
  language: SupportedLanguage
  players: GamePlayerState[]
  usedWords: Set<string>
  wordOptions: string[]
  selectedWord: string | null
  revealedHintIndices: Set<number>
  hintScheduleElapsed: number[]
  currentWordHint: string | null
  correctGuessers: Set<string>
  turnPointsAwarded: Map<string, number>
  turnCorrectGuessers: TurnCorrectGuesserSummary[]
  lastCorrectGuessers: TurnCorrectGuesserSummary[]
  lastTurnPointsAwarded: TurnPlayerPointsSummary[]
  pendingScoreWrites: Promise<void>
  finishedPersistPromise: Promise<void> | null
  turnEnding: boolean
  isFinished: boolean
  turnToken: number
  completedTurns: number
  timeRemaining: number
  totalTime: number
  lastRevealedWord: string | null
  lastRoundEndReason: RoundEndReason | null
  winners: GamePlayerState[]
  startedAt: string
  finishedAt: string | null
  countdownTimer: NodeJS.Timeout | null
  transitionTimer: NodeJS.Timeout | null
  disconnectGraceTimer: NodeJS.Timeout | null
}

const activeGames = new Map<string, InternalGameState>()

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1)
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

function clearCountdownTimer(game: InternalGameState): void {
  if (game.countdownTimer) {
    clearInterval(game.countdownTimer)
    game.countdownTimer = null
  }
}

function clearTransitionTimer(game: InternalGameState): void {
  if (game.transitionTimer) {
    clearTimeout(game.transitionTimer)
    game.transitionTimer = null
  }
}

function clearDisconnectGraceTimer(game: InternalGameState): void {
  if (game.disconnectGraceTimer) {
    clearTimeout(game.disconnectGraceTimer)
    game.disconnectGraceTimer = null
  }
}

function clearGameTimers(game: InternalGameState): void {
  clearCountdownTimer(game)
  clearTransitionTimer(game)
  clearDisconnectGraceTimer(game)
}

function getPlayerById(
  game: InternalGameState,
  playerId: string | null,
): GamePlayerState | null {
  if (!playerId) {
    return null
  }
  return game.players.find((player) => player.playerId === playerId) ?? null
}

function getCurrentDrawerId(game: InternalGameState): string | null {
  if (game.phase === 'game_ended') {
    return null
  }
  return game.turnOrder[game.turnIndex] ?? null
}

function clonePlayers(players: readonly GamePlayerState[]): GamePlayerState[] {
  return sortLeaderboard(players)
}

function buildTurnPointsSummary(
  game: InternalGameState,
): TurnPlayerPointsSummary[] {
  return sortLeaderboard(game.players).map((player) => ({
    playerId: player.playerId,
    username: player.username,
    pointsAwarded: game.turnPointsAwarded.get(player.playerId) ?? 0,
    totalScore: player.score,
  }))
}

function enqueueScoreWrite(
  game: InternalGameState,
  task: () => Promise<void>,
): void {
  if (mongoose.connection.readyState !== 1) {
    return
  }

  game.pendingScoreWrites = game.pendingScoreWrites
    .then(task)
    .catch((error) => {
      logger.error(
        `Failed to persist score update for room ${game.roomCode}`,
        error,
      )
    })
}

function resetScoresInDatabase(game: InternalGameState): void {
  enqueueScoreWrite(game, async () => {
    await RoomModel.updateOne(
      { code: game.roomCode },
      { $set: { 'players.$[].score': 0 } },
    )
  })
}

function incrementScoresInDatabase(
  game: InternalGameState,
  guesserId: string,
  guesserPoints: number,
  drawerId: string,
  drawerPoints: number,
): void {
  enqueueScoreWrite(game, async () => {
    await RoomModel.updateOne(
      { code: game.roomCode },
      {
        $inc: {
          'players.$[guesser].score': guesserPoints,
          'players.$[drawer].score': drawerPoints,
        },
      },
      {
        arrayFilters: [
          { 'guesser.playerId': guesserId },
          { 'drawer.playerId': drawerId },
        ],
      },
    )
  })
}

function resetTurnTracking(game: InternalGameState): void {
  game.correctGuessers.clear()
  game.turnPointsAwarded.clear()
  game.turnCorrectGuessers = []
  game.turnEnding = false
}

function getEligibleGuessers(game: InternalGameState): GamePlayerState[] {
  const drawerId = getCurrentDrawerId(game)
  if (!drawerId) {
    return []
  }
  return game.players.filter((player) => player.playerId !== drawerId)
}

function getCorrectGuessStats(game: InternalGameState): {
  correctGuesserIds: string[]
  correctGuessCount: number
  totalEligibleGuessers: number
} {
  const eligible = getEligibleGuessers(game)
  const correctGuesserIds = eligible
    .filter((player) => game.correctGuessers.has(player.playerId))
    .map((player) => player.playerId)

  return {
    correctGuesserIds,
    correctGuessCount: correctGuesserIds.length,
    totalEligibleGuessers: eligible.length,
  }
}

function buildGuessHistoryPayload(game: InternalGameState): GuessHistoryPayload {
  const stats = getCorrectGuessStats(game)
  return {
    roomCode: game.roomCode,
    round: game.round,
    turnNumber: Math.min(game.turnIndex + 1, game.turnOrder.length),
    entries: getGuessHistory(game.roomCode),
    correctPlayerIds: stats.correctGuesserIds,
    correctCount: stats.correctGuessCount,
    totalEligible: stats.totalEligibleGuessers,
  }
}

function toPublicState(game: InternalGameState): PublicGameState {
  const drawerId = getCurrentDrawerId(game)
  const drawer = getPlayerById(game, drawerId)
  const hasSelectedWord =
    game.phase === 'drawing' && game.selectedWord !== null
  const guessStats = getCorrectGuessStats(game)

  return {
    roomCode: game.roomCode,
    phase: game.phase,
    round: game.round,
    totalRounds: game.totalRounds,
    turnNumber: Math.min(game.turnIndex + 1, game.turnOrder.length),
    totalTurnsInRound: game.turnOrder.length,
    currentDrawerId: drawerId,
    currentDrawerUsername: drawer?.username ?? null,
    wordLength: hasSelectedWord && game.selectedWord
      ? getWordDisplayLength(game.selectedWord, game.language)
      : null,
    wordHint: hasSelectedWord && game.selectedWord
      ? (game.currentWordHint ?? maskWord(game.selectedWord, undefined, game.language))
      : null,
    correctGuesserIds: guessStats.correctGuesserIds,
    correctGuessCount: guessStats.correctGuessCount,
    totalEligibleGuessers: guessStats.totalEligibleGuessers,
    timeRemaining: game.timeRemaining,
    totalTime: game.totalTime,
    drawTime: game.drawTime,
    wordCount: game.wordCount,
    progressiveHints: game.progressiveHints,
    language: game.language,
    spectatorCount: getRoomSpectatorCount(game.roomCode),
    players: clonePlayers(game.players),
    lastRevealedWord: game.lastRevealedWord,
    lastRoundEndReason: game.lastRoundEndReason,
    lastCorrectGuessers: game.lastCorrectGuessers.map((entry) => ({ ...entry })),
    lastTurnPointsAwarded: game.lastTurnPointsAwarded.map((entry) => ({ ...entry })),
    winners: clonePlayers(game.winners),
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
  }
}

function emitWordOptionsToDrawer(game: InternalGameState): void {
  const io = getIO()
  if (!io || game.phase !== 'choosing_word') {
    return
  }

  const drawerId = getCurrentDrawerId(game)
  if (!drawerId) {
    return
  }

  const payload: WordOptionsPayload = {
    roomCode: game.roomCode,
    round: game.round,
    options: [...game.wordOptions],
    timeRemaining: game.timeRemaining,
    totalTime: game.totalTime,
  }

  const socketIds = getPlayerSocketIds(game.roomCode, drawerId)
  for (const socketId of socketIds) {
    io.to(socketId).emit('word:options', payload)
  }
}

function emitWordOptionsToSocket(
  game: InternalGameState,
  socketId: string,
): void {
  const io = getIO()
  if (!io || game.phase !== 'choosing_word') {
    return
  }

  const payload: WordOptionsPayload = {
    roomCode: game.roomCode,
    round: game.round,
    options: [...game.wordOptions],
    timeRemaining: game.timeRemaining,
    totalTime: game.totalTime,
  }

  io.to(socketId).emit('word:options', payload)
}

function resetHintState(game: InternalGameState): void {
  game.revealedHintIndices.clear()
  game.hintScheduleElapsed = []
  game.currentWordHint = null
}

function revealNextHintIfDue(game: InternalGameState, token: number): void {
  if (
    !game.progressiveHints ||
    game.isFinished ||
    game.turnEnding ||
    game.phase !== 'drawing' ||
    !game.selectedWord ||
    game.turnToken !== token ||
    game.timeRemaining <= 0 ||
    game.hintScheduleElapsed.length === 0
  ) {
    return
  }

  const elapsed = game.totalTime - game.timeRemaining
  const scheduleIndex = game.hintScheduleElapsed.findIndex((t) => elapsed >= t)
  if (scheduleIndex === -1) {
    return
  }

  // Consume all passed milestones up to this tick so each fires at most once.
  game.hintScheduleElapsed.splice(0, scheduleIndex + 1)

  const revealable = getRevealableIndices(game.selectedWord, game.language)
  const unrevealed = revealable.filter(
    (index) => !game.revealedHintIndices.has(index),
  )
  // Always keep at least one letter hidden so hints never expose the full word.
  if (unrevealed.length <= 1) {
    game.hintScheduleElapsed = []
    return
  }

  const chosenIndex = unrevealed[crypto.randomInt(0, unrevealed.length)]
  if (chosenIndex === undefined) {
    return
  }

  game.revealedHintIndices.add(chosenIndex)
  game.currentWordHint = maskWord(
    game.selectedWord,
    game.revealedHintIndices,
    game.language,
  )

  const io = getIO()
  if (io) {
    const hintPayload: HintUpdatedPayload = {
      roomCode: game.roomCode,
      round: game.round,
      wordLength: getWordDisplayLength(game.selectedWord, game.language),
      wordHint: game.currentWordHint,
      hintsRevealed: game.revealedHintIndices.size,
    }
    io.to(game.roomCode).emit('hint:updated', hintPayload)
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }
}

function startCountdown(
  game: InternalGameState,
  durationSeconds: number,
  onExpire: () => void,
): void {
  clearCountdownTimer(game)
  game.timeRemaining = durationSeconds
  game.totalTime = durationSeconds
  const token = game.turnToken

  game.countdownTimer = setInterval(() => {
    if (
      game.isFinished ||
      game.phase === 'game_ended' ||
      game.turnToken !== token
    ) {
      clearCountdownTimer(game)
      return
    }

    game.timeRemaining = Math.max(0, game.timeRemaining - 1)

    const io = getIO()
    if (io) {
      const timerPayload: TimerUpdatePayload = {
        roomCode: game.roomCode,
        phase: game.phase,
        timeRemaining: game.timeRemaining,
        totalTime: game.totalTime,
      }
      io.to(game.roomCode).emit('timer:update', timerPayload)
    }

    if (game.timeRemaining <= 0) {
      clearCountdownTimer(game)
      if (!game.isFinished && game.turnToken === token) {
        onExpire()
      }
      return
    }

    revealNextHintIfDue(game, token)
  }, 1000)
}

function emitWordSelectedEvents(game: InternalGameState, word: string): void {
  const io = getIO()
  if (!io) {
    return
  }

  const drawerId = getCurrentDrawerId(game) ?? ''
  const drawer = getPlayerById(game, drawerId)
  const publicPayload: WordSelectedPayload = {
    roomCode: game.roomCode,
    round: game.round,
    drawerId,
    drawerUsername: drawer?.username ?? 'Unknown',
    wordLength: getWordDisplayLength(word, game.language),
    wordHint: game.currentWordHint ?? maskWord(word, undefined, game.language),
    timeRemaining: game.timeRemaining,
    totalTime: game.totalTime,
  }

  const drawerSocketIds = drawerId
    ? getPlayerSocketIds(game.roomCode, drawerId)
    : []

  if (drawerSocketIds.length > 0) {
    const privatePayload: WordSelectedPayload = {
      ...publicPayload,
      word,
    }
    io.to(game.roomCode)
      .except(drawerSocketIds)
      .emit('word:selected', publicPayload)
    for (const socketId of drawerSocketIds) {
      io.to(socketId).emit('word:selected', privatePayload)
    }
  } else {
    io.to(game.roomCode).emit('word:selected', publicPayload)
  }
}

function applySelectedWord(game: InternalGameState, word: string): void {
  if (
    game.isFinished ||
    game.phase !== 'choosing_word'
  ) {
    return
  }
  game.turnToken += 1
  clearCountdownTimer(game)
  clearCanvas(game.roomCode)
  clearGuessHistory(game.roomCode)
  resetTurnTracking(game)
  resetHintState(game)
  game.selectedWord = word
  game.usedWords.add(word)
  game.wordOptions = []
  game.phase = 'drawing'
  game.currentWordHint = maskWord(word, undefined, game.language)
  game.hintScheduleElapsed = game.progressiveHints
    ? buildHintSchedule(word, game.drawTime, game.language)
    : []
  game.timeRemaining = game.drawTime
  game.totalTime = game.drawTime

  const io = getIO()
  if (io) {
    emitWordSelectedEvents(game, word)
    io.to(game.roomCode).emit('draw:cleared', { roomCode: game.roomCode })
    io.to(game.roomCode).emit('guess:history', buildGuessHistoryPayload(game))
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }

  startCountdown(game, game.drawTime, () => {
    endCurrentTurn(game.roomCode, 'timeout')
  })
}

async function persistRoomFinished(game: InternalGameState): Promise<void> {
  try {
    await game.pendingScoreWrites
    if (mongoose.connection.readyState !== 1) {
      return
    }
    await RoomModel.updateOne(
      { code: game.roomCode },
      { $set: { status: 'finished' } },
    )
  } catch (error) {
    logger.error(`Failed to mark room ${game.roomCode} as finished`, error)
  }
}

function finishGame(game: InternalGameState): void {
  if (game.isFinished || game.phase === 'game_ended') {
    return
  }

  game.isFinished = true
  game.turnToken += 1
  clearGameTimers(game)
  deleteCanvas(game.roomCode)
  deleteChatHistory(game.roomCode)
  clearGuessHistory(game.roomCode)
  resetHintState(game)
  game.correctGuessers.clear()
  game.turnEnding = true
  game.phase = 'game_ended'
  game.selectedWord = null
  game.wordOptions = []
  game.timeRemaining = 0
  game.totalTime = 0
  game.finishedAt = new Date().toISOString()
  game.winners = computeWinners(game.players)

  const io = getIO()
  if (io) {
    const endedPayload: GameEndedPayload = {
      roomCode: game.roomCode,
      totalRounds: game.totalRounds,
      players: clonePlayers(game.players),
      winners: clonePlayers(game.winners),
      finishedAt: game.finishedAt,
    }
    io.to(game.roomCode).emit('game:ended', endedPayload)
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }

  game.finishedPersistPromise = persistRoomFinished(game)
  logger.info(`Game ended for room ${game.roomCode}`)
}

export async function awaitGamePersistence(rawRoomCode: string): Promise<void> {
  const game = activeGames.get(rawRoomCode.toUpperCase())
  if (game?.finishedPersistPromise) {
    await game.finishedPersistPromise
  }
}

function hasMoreTurns(game: InternalGameState): boolean {
  if (game.isFinished || game.round > game.totalRounds) {
    return false
  }
  const totalScheduledTurns = game.totalRounds * game.turnOrder.length
  if (game.completedTurns >= totalScheduledTurns) {
    return false
  }
  const isLastTurnInRound = game.turnIndex >= game.turnOrder.length - 1
  const isLastRound = game.round >= game.totalRounds
  return !(isLastTurnInRound && isLastRound)
}

function advanceTurnOrder(game: InternalGameState): boolean {
  if (game.isFinished || game.phase === 'game_ended') {
    return false
  }

  if (game.turnIndex < game.turnOrder.length - 1) {
    game.turnIndex += 1
    return true
  }

  if (game.round >= game.totalRounds) {
    return false
  }

  const previousDrawerId = game.turnOrder[game.turnIndex]
  game.round += 1
  game.turnIndex = 0

  const nextOrder = shuffle(game.players.map((player) => player.playerId))
  if (nextOrder.length > 1 && nextOrder[0] === previousDrawerId) {
    const swapIndex = crypto.randomInt(1, nextOrder.length)
    const temp = nextOrder[0]
    nextOrder[0] = nextOrder[swapIndex]
    nextOrder[swapIndex] = temp
  }
  game.turnOrder = nextOrder
  return true
}

function startTurn(game: InternalGameState): void {
  if (
    game.isFinished ||
    game.phase === 'game_ended' ||
    game.round > game.totalRounds ||
    game.completedTurns >= game.totalRounds * game.turnOrder.length
  ) {
    finishGame(game)
    return
  }

  game.turnToken += 1
  clearGameTimers(game)
  clearCanvas(game.roomCode)
  clearGuessHistory(game.roomCode)
  resetTurnTracking(game)
  resetHintState(game)
  game.lastCorrectGuessers = []
  game.lastTurnPointsAwarded = []
  game.phase = 'choosing_word'
  game.selectedWord = null
  game.lastRevealedWord = null
  game.lastRoundEndReason = null
  game.wordOptions = pickWordOptions(game.wordCount, game.usedWords, game.language)
  game.timeRemaining = GAME_TIMINGS.wordChoiceSeconds
  game.totalTime = GAME_TIMINGS.wordChoiceSeconds

  const drawerId = getCurrentDrawerId(game) ?? ''
  const drawer = getPlayerById(game, drawerId)

  const io = getIO()
  if (io) {
    const turnPayload: TurnStartedPayload = {
      roomCode: game.roomCode,
      round: game.round,
      totalRounds: game.totalRounds,
      turnNumber: game.turnIndex + 1,
      totalTurnsInRound: game.turnOrder.length,
      drawerId,
      drawerUsername: drawer?.username ?? 'Unknown',
      phase: 'choosing_word',
      timeRemaining: game.timeRemaining,
      totalTime: game.totalTime,
      players: clonePlayers(game.players),
    }
    io.to(game.roomCode).emit('draw:cleared', { roomCode: game.roomCode })
    io.to(game.roomCode).emit('guess:history', buildGuessHistoryPayload(game))
    io.to(game.roomCode).emit('turn:started', turnPayload)
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }

  emitWordOptionsToDrawer(game)

  const choiceTurnToken = game.turnToken
  startCountdown(game, GAME_TIMINGS.wordChoiceSeconds, () => {
    if (
      game.isFinished ||
      game.phase !== 'choosing_word' ||
      game.turnToken !== choiceTurnToken
    ) {
      return
    }
    const fallbackWord = game.wordOptions[0]
    if (fallbackWord) {
      applySelectedWord(game, fallbackWord)
    } else {
      endCurrentTurn(game.roomCode, 'timeout')
    }
  })
}

export function endCurrentTurn(
  rawRoomCode: string,
  reason: RoundEndReason,
): void {
  const game = activeGames.get(rawRoomCode.toUpperCase())
  if (
    !game ||
    game.isFinished ||
    game.turnEnding ||
    game.phase === 'round_ended' ||
    game.phase === 'game_ended'
  ) {
    return
  }

  game.turnEnding = true
  game.turnToken += 1
  game.completedTurns += 1
  clearGameTimers(game)

  const revealedWord = game.selectedWord ?? game.wordOptions[0] ?? ''
  const drawerId = getCurrentDrawerId(game) ?? ''
  const drawer = getPlayerById(game, drawerId)
  const isGameOver = !hasMoreTurns(game)

  game.phase = 'round_ended'
  game.lastRevealedWord = revealedWord
  game.lastRoundEndReason = reason
  game.lastCorrectGuessers = game.turnCorrectGuessers.map((entry) => ({
    ...entry,
  }))
  game.lastTurnPointsAwarded = buildTurnPointsSummary(game)
  resetHintState(game)
  game.selectedWord = null
  game.wordOptions = []
  game.timeRemaining = isGameOver ? 0 : GAME_TIMINGS.roundTransitionSeconds
  game.totalTime = isGameOver ? 0 : GAME_TIMINGS.roundTransitionSeconds

  const io = getIO()
  if (io) {
    const roundEndedPayload: RoundEndedPayload = {
      roomCode: game.roomCode,
      round: game.round,
      totalRounds: game.totalRounds,
      drawerId,
      drawerUsername: drawer?.username ?? 'Unknown',
      word: revealedWord,
      reason,
      isGameOver,
      nextTransitionSeconds: isGameOver
        ? 0
        : GAME_TIMINGS.roundTransitionSeconds,
      players: clonePlayers(game.players),
      correctGuessers: game.lastCorrectGuessers.map((entry) => ({ ...entry })),
      turnPointsAwarded: game.lastTurnPointsAwarded.map((entry) => ({
        ...entry,
      })),
    }
    io.to(game.roomCode).emit('round:ended', roundEndedPayload)
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }

  if (isGameOver) {
    finishGame(game)
    return
  }

  const transitionToken = game.turnToken
  game.transitionTimer = setTimeout(() => {
    if (
      game.isFinished ||
      game.phase !== 'round_ended' ||
      game.turnToken !== transitionToken
    ) {
      return
    }
    if (!advanceTurnOrder(game)) {
      finishGame(game)
      return
    }
    startTurn(game)
  }, GAME_TIMINGS.roundTransitionSeconds * 1000)
}

export function initializeGameForRoom(room: SerializedRoom): PublicGameState {
  const existing = activeGames.get(room.code)
  if (existing && existing.phase !== 'game_ended') {
    return toPublicState(existing)
  }

  if (existing) {
    clearGameTimers(existing)
    activeGames.delete(room.code)
  }

  if (room.players.length < 2) {
    throw new AppError(
      400,
      'At least 2 players are required to start the game',
      'NOT_ENOUGH_PLAYERS',
    )
  }

  const players: GamePlayerState[] = room.players.map((player) => ({
    playerId: player.playerId,
    username: player.username,
    ...(player.avatar ? { avatar: { ...player.avatar } } : {}),
    score: 0,
    isHost: player.playerId === room.hostPlayerId,
    connected: isPlayerSocketConnected(room.code, player.playerId),
  }))

  const turnOrder = shuffle(players.map((player) => player.playerId))
  const language: SupportedLanguage = isSupportedLanguage(room.settings.language)
    ? room.settings.language
    : DEFAULT_LANGUAGE

  const game: InternalGameState = {
    roomCode: room.code,
    hostPlayerId: room.hostPlayerId,
    phase: 'choosing_word',
    round: 1,
    totalRounds: room.settings.rounds,
    turnOrder,
    turnIndex: 0,
    drawTime: room.settings.drawTime,
    wordCount: room.settings.wordCount,
    progressiveHints: Boolean(room.settings.progressiveHints),
    language,
    players,
    usedWords: new Set<string>(),
    wordOptions: [],
    selectedWord: null,
    revealedHintIndices: new Set<number>(),
    hintScheduleElapsed: [],
    currentWordHint: null,
    correctGuessers: new Set<string>(),
    turnPointsAwarded: new Map<string, number>(),
    turnCorrectGuessers: [],
    lastCorrectGuessers: [],
    lastTurnPointsAwarded: [],
    pendingScoreWrites: Promise.resolve(),
    finishedPersistPromise: null,
    turnEnding: false,
    isFinished: false,
    turnToken: 0,
    completedTurns: 0,
    timeRemaining: GAME_TIMINGS.wordChoiceSeconds,
    totalTime: GAME_TIMINGS.wordChoiceSeconds,
    lastRevealedWord: null,
    lastRoundEndReason: null,
    winners: [],
    startedAt: new Date().toISOString(),
    finishedAt: null,
    countdownTimer: null,
    transitionTimer: null,
    disconnectGraceTimer: null,
  }

  activeGames.set(room.code, game)
  clearCanvas(room.code)
  deleteChatHistory(room.code)
  clearGuessHistory(room.code)
  resetScoresInDatabase(game)

  const io = getIO()
  if (io) {
    io.to(room.code).emit('game:started', toPublicState(game))
  }

  startTurn(game)

  logger.info(
    `Game initialized for room ${room.code} with ${players.length} players and ${game.totalRounds} rounds`,
  )

  return toPublicState(game)
}

export function selectWordForTurn(
  rawRoomCode: string,
  playerId: string,
  rawWord: unknown,
): PublicGameState {
  const roomCode = validateRoomCode(rawRoomCode)
  const game = activeGames.get(roomCode)

  if (!game) {
    throw new AppError(404, 'No active game found for this room', 'GAME_NOT_FOUND')
  }

  if (game.phase !== 'choosing_word') {
    throw new AppError(
      409,
      'Word selection is not active right now',
      'INVALID_GAME_PHASE',
    )
  }

  const currentDrawerId = getCurrentDrawerId(game)
  if (!currentDrawerId || currentDrawerId !== playerId) {
    throw new AppError(
      403,
      'Only the current drawer can select a word',
      'NOT_CURRENT_DRAWER',
    )
  }

  if (typeof rawWord !== 'string') {
    throw new AppError(400, 'Selected word must be a string', 'INVALID_WORD')
  }

  const candidate = rawWord.trim()
  const matchedOption = game.wordOptions.find(
    (option) => option.toLowerCase() === candidate.toLowerCase(),
  )

  if (!matchedOption) {
    throw new AppError(
      400,
      'Selected word is not among the offered options',
      'WORD_NOT_ALLOWED',
    )
  }

  applySelectedWord(game, matchedOption)
  return toPublicState(game)
}

export function assertCanDraw(rawRoomCode: string, playerId: string): void {
  const roomCode = validateRoomCode(rawRoomCode)
  const game = activeGames.get(roomCode)

  if (!game) {
    throw new AppError(404, 'No active game found for this room', 'GAME_NOT_FOUND')
  }

  if (game.phase !== 'drawing') {
    throw new AppError(
      409,
      'Drawing is only allowed during an active drawing phase',
      'INVALID_GAME_PHASE',
    )
  }

  const currentDrawerId = getCurrentDrawerId(game)
  if (!currentDrawerId || currentDrawerId !== playerId) {
    throw new AppError(
      403,
      'Only the current drawer can draw or clear the canvas',
      'NOT_CURRENT_DRAWER',
    )
  }
}

export function submitGuess(
  rawRoomCode: string,
  playerId: string,
  username: string,
  displayGuess: string,
): GuessSubmitResult {
  const roomCode = validateRoomCode(rawRoomCode)
  const game = activeGames.get(roomCode)

  if (!game) {
    throw new AppError(404, 'No active game found for this room', 'GAME_NOT_FOUND')
  }

  if (game.phase !== 'drawing' || !game.selectedWord || game.turnEnding) {
    throw new AppError(
      409,
      'Guesses are only accepted during an active drawing turn',
      'INVALID_GAME_PHASE',
    )
  }

  const player = getPlayerById(game, playerId)
  if (!player) {
    throw new AppError(403, 'You are not a player in this game', 'NOT_IN_GAME')
  }

  const currentDrawerId = getCurrentDrawerId(game)
  if (currentDrawerId && currentDrawerId === playerId) {
    throw new AppError(
      403,
      'The current drawer cannot guess their own word',
      'DRAWER_CANNOT_GUESS',
    )
  }

  if (game.correctGuessers.has(playerId)) {
    throw new AppError(
      409,
      'You have already guessed the word correctly for this turn',
      'ALREADY_GUESSED',
    )
  }

  const isMatch =
    normalizeGuessForComparison(displayGuess, game.language) ===
    normalizeGuessForComparison(game.selectedWord, game.language)

  if (!isMatch) {
    const entry = recordIncorrectGuess(
      game.roomCode,
      playerId,
      username,
      displayGuess,
    )
    return {
      outcome: 'incorrect',
      entry,
    }
  }

  // Record synchronously before any async work so concurrent guesses cannot duplicate.
  game.correctGuessers.add(playerId)

  const drawer = getPlayerById(game, currentDrawerId)
  const remainingSeconds = Math.max(0, Math.floor(game.timeRemaining))
  const guesserPoints = calculateGuesserPoints(remainingSeconds)
  const drawerPoints = drawer ? calculateDrawerPointsPerGuess() : 0

  player.score += guesserPoints
  game.turnPointsAwarded.set(
    playerId,
    (game.turnPointsAwarded.get(playerId) ?? 0) + guesserPoints,
  )

  if (drawer) {
    drawer.score += drawerPoints
    game.turnPointsAwarded.set(
      drawer.playerId,
      (game.turnPointsAwarded.get(drawer.playerId) ?? 0) + drawerPoints,
    )
    incrementScoresInDatabase(
      game,
      playerId,
      guesserPoints,
      drawer.playerId,
      drawerPoints,
    )
  }

  const notice = recordCorrectGuessNotice(game.roomCode, playerId, username)
  game.turnCorrectGuessers.push({
    playerId,
    username,
    pointsAwarded: guesserPoints,
    guessedAt: notice.timestamp,
  })

  const eligible = getEligibleGuessers(game)
  const connectedEligible = eligible.filter((p) => p.connected)
  const activePool = connectedEligible.length > 0 ? connectedEligible : eligible
  const allGuessed =
    activePool.length > 0 &&
    activePool.every((p) => game.correctGuessers.has(p.playerId))

  const stats = getCorrectGuessStats(game)

  const scoreUpdate: ScoreUpdatedPayload = {
    roomCode: game.roomCode,
    round: game.round,
    guesserId: playerId,
    guesserUsername: username,
    guesserPointsAwarded: guesserPoints,
    drawerId: drawer?.playerId ?? '',
    drawerUsername: drawer?.username ?? 'Unknown',
    drawerPointsAwarded: drawerPoints,
    remainingSeconds,
    players: clonePlayers(game.players),
  }

  return {
    outcome: 'correct',
    entry: {
      ...notice,
      correctCount: stats.correctGuessCount,
      totalEligible: stats.totalEligibleGuessers,
      guesserPointsAwarded: guesserPoints,
      drawerPointsAwarded: drawerPoints,
    },
    scoreUpdate,
    allGuessed,
  }
}

export function getGuessSyncPayload(
  rawRoomCode: string,
): GuessHistoryPayload | null {
  const roomCode = validateRoomCode(rawRoomCode)
  const game = activeGames.get(roomCode)
  return game ? buildGuessHistoryPayload(game) : null
}

export function emitGameStateToRoom(rawRoomCode: string): void {
  const io = getIO()
  if (!io) {
    return
  }
  const game = activeGames.get(rawRoomCode.toUpperCase())
  if (!game) {
    return
  }
  io.to(game.roomCode).emit('game:state', toPublicState(game))
}

export function getPublicGameState(rawRoomCode: unknown): PublicGameState | null {
  const roomCode = validateRoomCode(rawRoomCode)
  const game = activeGames.get(roomCode)
  return game ? toPublicState(game) : null
}

export function syncGameStateForSocket(
  roomCode: string,
  socketId: string,
  playerId?: string,
  includeLiveState = false,
): void {
  const io = getIO()
  if (!io) {
    return
  }

  const game = activeGames.get(roomCode.toUpperCase())
  if (!game) {
    return
  }

  io.to(socketId).emit('game:state', toPublicState(game))

  if (playerId || includeLiveState) {
    io.to(socketId).emit('draw:state', {
      roomCode: game.roomCode,
      strokes: getCanvasState(game.roomCode),
      canUndo: playerId ? canUndoCanvas(game.roomCode) : false,
    })
    io.to(socketId).emit('guess:history', buildGuessHistoryPayload(game))
  }

  if (
    playerId &&
    game.phase === 'choosing_word' &&
    getCurrentDrawerId(game) === playerId
  ) {
    emitWordOptionsToSocket(game, socketId)
  } else if (
    playerId &&
    game.phase === 'drawing' &&
    game.selectedWord &&
    getCurrentDrawerId(game) === playerId
  ) {
    const drawer = getPlayerById(game, playerId)
    const privatePayload: WordSelectedPayload = {
      roomCode: game.roomCode,
      round: game.round,
      drawerId: playerId,
      drawerUsername: drawer?.username ?? 'Unknown',
      wordLength: getWordDisplayLength(game.selectedWord, game.language),
      wordHint:
        game.currentWordHint ??
        maskWord(game.selectedWord, undefined, game.language),
      word: game.selectedWord,
      timeRemaining: game.timeRemaining,
      totalTime: game.totalTime,
    }
    io.to(socketId).emit('word:selected', privatePayload)
  }
}

export function handlePlayerConnected(
  roomCode: string,
  playerId: string,
): void {
  const game = activeGames.get(roomCode.toUpperCase())
  if (!game || game.isFinished || game.phase === 'game_ended') {
    return
  }

  const player = getPlayerById(game, playerId)
  if (!player) {
    return
  }

  const wasDisconnected = !player.connected
  player.connected = true

  if (getCurrentDrawerId(game) === playerId) {
    clearDisconnectGraceTimer(game)
  }

  if (wasDisconnected) {
    const io = getIO()
    if (io) {
      io.to(game.roomCode).emit('game:state', toPublicState(game))
    }
  }
}

export function handlePlayerDisconnected(
  roomCode: string,
  playerId: string,
): void {
  const game = activeGames.get(roomCode.toUpperCase())
  if (!game || game.isFinished || game.phase === 'game_ended') {
    return
  }

  // Player may still have another open tab/socket for the same playerId.
  if (isPlayerSocketConnected(roomCode, playerId)) {
    return
  }

  const player = getPlayerById(game, playerId)
  if (!player) {
    return
  }

  player.connected = false

  const io = getIO()
  if (io) {
    io.to(game.roomCode).emit('game:state', toPublicState(game))
  }

  const hasConnectedOther = game.players.some(
    (item) => item.playerId !== playerId && item.connected,
  )

  if (
    !game.isFinished &&
    getCurrentDrawerId(game) === playerId &&
    hasConnectedOther &&
    (game.phase === 'choosing_word' || game.phase === 'drawing')
  ) {
    clearDisconnectGraceTimer(game)
    const graceToken = game.turnToken
    game.disconnectGraceTimer = setTimeout(() => {
      if (
        !game.isFinished &&
        game.turnToken === graceToken &&
        getCurrentDrawerId(game) === playerId &&
        !isPlayerSocketConnected(game.roomCode, playerId) &&
        (game.phase === 'choosing_word' || game.phase === 'drawing')
      ) {
        endCurrentTurn(game.roomCode, 'drawer_disconnected')
      }
    }, GAME_TIMINGS.drawerDisconnectGraceSeconds * 1000)
  }
}

export function cleanupAllGames(): void {
  for (const game of activeGames.values()) {
    clearGameTimers(game)
  }
  activeGames.clear()
  clearAllCanvases()
  clearAllRateLimits()
  clearAllChatHistories()
  clearAllChatRateLimits()
  clearAllGuessHistories()
  clearAllGuessRateLimits()
}
