import mongoose from 'mongoose'
import { env } from './env'
import { logger } from '../utils/logger'

export type DatabaseStatus =
  | 'disconnected'
  | 'connected'
  | 'connecting'
  | 'disconnecting'

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

export function getDatabaseStatus(): DatabaseStatus {
  return READY_STATE_MAP[mongoose.connection.readyState] ?? 'disconnected'
}

export async function connectDatabase(): Promise<boolean> {
  if (!env.mongodbUri) {
    if (env.nodeEnv === 'production') {
      throw new Error('MONGODB_URI is required in production.')
    }

    logger.warn(
      'MONGODB_URI is not set. Skipping MongoDB connection until configured in server/.env.',
    )
    return false
  }

  await mongoose.connect(env.mongodbUri)
  logger.info('Connected to MongoDB')
  return true
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
    logger.info('Disconnected from MongoDB')
  }
}
