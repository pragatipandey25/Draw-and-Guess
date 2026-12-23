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
}
