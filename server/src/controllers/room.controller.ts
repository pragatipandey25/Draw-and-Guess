import type { NextFunction, Request, Response } from 'express'
import { getPublicGameState } from '../services/game.service'
import {
  createRoom,
  getRoomByCode,
  joinRoom,
  startRoom,
  updatePlayerReady,
} from '../services/room.service'

export async function createRoomHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await createRoom(req.body ?? {})
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export async function joinRoomHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await joinRoom(req.body ?? {})
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function getRoomHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const room = await getRoomByCode(req.params.code)
    res.status(200).json({ room })
  } catch (error) {
    next(error)
  }
}

export async function startRoomHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = (req.body ?? {}) as { playerId?: unknown }
    const room = await startRoom(req.params.code, body.playerId)
    res.status(200).json({ room })
  } catch (error) {
    next(error)
  }
}

export async function updateReadyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const room = await updatePlayerReady(req.params.code, req.body ?? {})
    res.status(200).json({ room })
  } catch (error) {
    next(error)
  }
}

export async function getGameStateHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await getRoomByCode(req.params.code)
    const game = getPublicGameState(req.params.code)
    res.status(200).json({ game })
  } catch (error) {
    next(error)
  }
}
