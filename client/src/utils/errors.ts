import axios from 'axios'
import type { ApiErrorResponse } from '../types/index.ts'

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const serverMessage = error.response?.data?.message
    if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      return serverMessage
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Unable to reach the server. Please make sure the backend is running.'
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }

  return fallback
}
