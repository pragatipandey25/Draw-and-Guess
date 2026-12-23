import type { Request, Response } from 'express'
import { getDatabaseStatus } from '../config/database'

export function getHealth(_req: Request, res: Response): void {
  const database = getDatabaseStatus()
  const isConnected = database === 'connected'

  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'error',
    timestamp: new Date().toISOString(),
    database,
  })
}
