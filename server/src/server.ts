import http from 'http'
import app from './app'
import { connectDatabase, disconnectDatabase } from './config/database'
import { env } from './config/env'
import { initSocket } from './config/socket'
import { cleanupAllGames } from './services/game.service'
import { clearSocketRegistry } from './services/socketRegistry.service'
import { logger } from './utils/logger'

async function startServer(): Promise<void> {
  const httpServer = http.createServer(app)
  const io = initSocket(httpServer)

  try {
    await connectDatabase()
  } catch (error) {
    logger.error('Failed to connect to MongoDB', error)
    process.exit(1)
  }

  httpServer.listen(env.port, '0.0.0.0', () => {
    const location =
      env.nodeEnv === 'production'
        ? `0.0.0.0:${env.port}`
        : `http://localhost:${env.port}`
    logger.info(
      `Server listening on ${location} (${env.nodeEnv})`,
    )
  })

  const shutdown = (signal: string): void => {
    logger.info(`Received ${signal}. Shutting down gracefully...`)
    cleanupAllGames()
    clearSocketRegistry()
    io.close(() => {
      httpServer.close(async () => {
        await disconnectDatabase()
        process.exit(0)
      })
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

void startServer()
