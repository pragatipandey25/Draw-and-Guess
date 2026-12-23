import cors from 'cors'
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import mongoose from 'mongoose'
import { env } from './config/env'
import apiRouter from './routes'
import { AppError } from './utils/appError'
import { logger } from './utils/logger'

const app = express()

app.use(
  cors({
    origin: env.clientOrigins,
  }),
)
app.use(express.json())

app.use('/api', apiRouter)

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    message: 'Route not found',
  })
})

app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        message: err.message,
        ...(err.code ? { code: err.code } : {}),
      })
      return
    }

    if (err instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(err.errors)[0]
      res.status(400).json({
        message: firstError?.message || 'Validation failed',
        code: 'VALIDATION_ERROR',
      })
      return
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({
        message: 'Invalid JSON request body',
        code: 'INVALID_JSON',
      })
      return
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: unknown }).code === 11000
    ) {
      res.status(409).json({
        message: 'A record with this unique value already exists',
        code: 'DUPLICATE_KEY',
      })
      return
    }

    const message = err instanceof Error ? err.message : String(err)
    logger.error('Unhandled server error', message)
    res.status(500).json({
      message: 'Internal server error',
    })
  },
)

export default app
