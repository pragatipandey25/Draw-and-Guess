import type { DrawPoint, DrawStroke, DrawTool } from '../types/drawing.types'
import { AppError } from './appError'

export const DRAW_LIMITS = {
  minBrushSize: 1,
  maxBrushSize: 40,
  minCoord: -0.05,
  maxCoord: 1.05,
  eraserColor: '#FFFFFF',
  maxStrokesPerRoom: 5000,
} as const

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/
const STROKE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/

function validateTool(rawTool: unknown): DrawTool {
  if (rawTool === 'pencil' || rawTool === 'eraser') {
    return rawTool
  }
  throw new AppError(400, 'Invalid drawing tool', 'INVALID_DRAW_PAYLOAD')
}

function validateColor(rawColor: unknown, tool: DrawTool): string {
  if (tool === 'eraser') {
    return DRAW_LIMITS.eraserColor
  }

  if (typeof rawColor !== 'string' || !HEX_COLOR_REGEX.test(rawColor.trim())) {
    throw new AppError(
      400,
      'Color must be a valid 6-digit hex value (e.g. #000000)',
      'INVALID_DRAW_PAYLOAD',
    )
  }

  return rawColor.trim().toUpperCase()
}

function validateBrushSize(rawSize: unknown): number {
  if (
    typeof rawSize !== 'number' ||
    !Number.isFinite(rawSize) ||
    rawSize < DRAW_LIMITS.minBrushSize ||
    rawSize > DRAW_LIMITS.maxBrushSize
  ) {
    throw new AppError(
      400,
      `Brush size must be between ${DRAW_LIMITS.minBrushSize} and ${DRAW_LIMITS.maxBrushSize}`,
      'INVALID_DRAW_PAYLOAD',
    )
  }

  return Math.round(rawSize * 10) / 10
}

function clampCoord(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function validatePoint(rawPoint: unknown, label: string): DrawPoint {
  if (typeof rawPoint !== 'object' || rawPoint === null) {
    throw new AppError(
      400,
      `Invalid ${label} point in drawing payload`,
      'INVALID_DRAW_PAYLOAD',
    )
  }

  const obj = rawPoint as Record<string, unknown>
  const { x, y } = obj

  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    throw new AppError(
      400,
      `${label} coordinates must be finite numbers`,
      'INVALID_DRAW_PAYLOAD',
    )
  }

  if (
    x < DRAW_LIMITS.minCoord ||
    x > DRAW_LIMITS.maxCoord ||
    y < DRAW_LIMITS.minCoord ||
    y > DRAW_LIMITS.maxCoord
  ) {
    throw new AppError(
      400,
      `${label} coordinates must be normalized between 0 and 1`,
      'INVALID_DRAW_PAYLOAD',
    )
  }

  return {
    x: Math.round(clampCoord(x) * 10000) / 10000,
    y: Math.round(clampCoord(y) * 10000) / 10000,
  }
}

export function validateDrawStroke(rawStroke: unknown): DrawStroke {
  if (typeof rawStroke !== 'object' || rawStroke === null) {
    throw new AppError(
      400,
      'Drawing stroke payload must be an object',
      'INVALID_DRAW_PAYLOAD',
    )
  }

  const obj = rawStroke as Record<string, unknown>
  const tool = validateTool(obj.tool)
  const color = validateColor(obj.color, tool)
  const size = validateBrushSize(obj.size)
  const from = validatePoint(obj.from, 'from')
  const to = validatePoint(obj.to, 'to')

  let strokeId: string | undefined
  if (obj.strokeId !== undefined && obj.strokeId !== null) {
    if (
      typeof obj.strokeId !== 'string' ||
      !STROKE_ID_REGEX.test(obj.strokeId.trim())
    ) {
      throw new AppError(
        400,
        'strokeId must be 1–64 alphanumeric, hyphen, or underscore characters',
        'INVALID_DRAW_PAYLOAD',
      )
    }
    strokeId = obj.strokeId.trim()
  }

  return {
    from,
    to,
    color,
    size,
    tool,
    ...(strokeId ? { strokeId } : {}),
  }
}
