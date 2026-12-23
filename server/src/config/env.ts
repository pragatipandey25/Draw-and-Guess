import dotenv from 'dotenv'

dotenv.config()

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535
    ? parsed
    : fallback
}

function parseOrigins(value: string | undefined): string[] {
  if (!value) {
    return ['http://localhost:5173']
  }

  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePort(process.env.PORT, 5000),
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  mongodbUri: process.env.MONGODB_URI?.trim() || undefined,
} as const
