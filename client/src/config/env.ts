const DEFAULT_SERVER_URL = 'http://localhost:5000'

function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

function resolveClientEnv(): { apiUrl: string; socketUrl: string } {
  const rawApiUrl = import.meta.env.VITE_API_URL
  const rawSocketUrl = import.meta.env.VITE_SOCKET_URL

  if (import.meta.env.PROD) {
    const missing: string[] = []
    if (!rawApiUrl || rawApiUrl.trim().length === 0) {
      missing.push('VITE_API_URL')
    }
    if (!rawSocketUrl || rawSocketUrl.trim().length === 0) {
      missing.push('VITE_SOCKET_URL')
    }

    if (missing.length > 0) {
      throw new Error(
        `Missing required production frontend environment variable(s): ${missing.join(', ')}. Configure them in your hosting provider and rebuild.`,
      )
    }

    return {
      apiUrl: normalizeUrl(rawApiUrl),
      socketUrl: normalizeUrl(rawSocketUrl),
    }
  }

  return {
    apiUrl: normalizeUrl(rawApiUrl || `${DEFAULT_SERVER_URL}/api`),
    socketUrl: normalizeUrl(rawSocketUrl || DEFAULT_SERVER_URL),
  }
}

export const env = resolveClientEnv()
