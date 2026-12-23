import cors from 'cors'
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import { env } from './config/env'
import apiRouter from './routes'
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
  (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    logger.error('Unhandled server error', err.message)
    res.status(500).json({
      message: 'Internal server error',
    })
  },
)

export default app
