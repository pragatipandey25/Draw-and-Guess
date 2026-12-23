import type { Request, Response } from 'express'
import { getDatabaseStatus } from '../config/database'

export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  })
}
