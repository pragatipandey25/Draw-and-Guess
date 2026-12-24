export type DrawTool = 'pencil' | 'eraser'

export interface DrawPoint {
  x: number
  y: number
}

export interface DrawStroke {
  from: DrawPoint
  to: DrawPoint
  color: string
  size: number
  tool: DrawTool
  /** Optional client-generated ID grouping segments of one continuous pointer gesture for stroke-level undo. */
  strokeId?: string
}

export interface DrawStrokePayload {
  roomCode: string
  stroke: DrawStroke
}

export interface DrawClearedPayload {
  roomCode: string
}

export interface DrawStatePayload {
  roomCode: string
  strokes: DrawStroke[]
  canUndo?: boolean
}
