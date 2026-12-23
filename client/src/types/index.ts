export type DatabaseStatus =
  | 'disconnected'
  | 'connected'
  | 'connecting'
  | 'disconnecting'

export interface HealthResponse {
  status: 'ok'
  timestamp: string
  database: DatabaseStatus
}
