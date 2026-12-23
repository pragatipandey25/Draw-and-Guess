const DEFAULT_SERVER_URL = 'http://localhost:5000'

export const env = {
  apiUrl: import.meta.env.VITE_API_URL || `${DEFAULT_SERVER_URL}/api`,
  socketUrl: import.meta.env.VITE_SOCKET_URL || DEFAULT_SERVER_URL,
} as const
