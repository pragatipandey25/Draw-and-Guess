import dotenv from 'dotenv'

dotenv.config()

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535
    ? parsed
    : fallback
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '')
}

function parseOrigins(
  value: string | undefined,
  isProduction: boolean,
): string[] {
  const origins = value
    ? value.split(',').map(normalizeOrigin).filter(Boolean)
    : []

  if (origins.length > 0) {
    return origins
  }

  if (isProduction) {
    return []
  }

  return ['http://localhost:5173']
}

const nodeEnv = process.env.NODE_ENV?.trim() || 'development'
const isProduction = nodeEnv === 'production'
const port = parsePort(process.env.PORT, 5000)
const clientOrigins = parseOrigins(process.env.CLIENT_ORIGIN, isProduction)
const mongodbUri = process.env.MONGODB_URI?.trim() || undefined

if (isProduction) {
  const missing: string[] = []
  if (!mongodbUri) {
    missing.push('MONGODB_URI')
  }
  if (clientOrigins.length === 0) {
    missing.push('CLIENT_ORIGIN')
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variable(s): ${missing.join(', ')}.`,
    )
  }
}

export const env = {
  nodeEnv,
  port,
  clientOrigins,
  mongodbUri,
} as const
