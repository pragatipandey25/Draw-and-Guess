import { useState, type FormEvent } from 'react'
import { Globe, Lightbulb, Loader2, Lock, Play } from 'lucide-react'
import {
  DEFAULT_LANGUAGE,
  DEFAULT_ROOM_SETTINGS,
  ROOM_LIMITS,
  validateUsernameClient,
} from '../constants/room.ts'
import type { GameLanguage, RoomSettings } from '../types/index.ts'
import { Alert } from './Alert.tsx'

interface CreateRoomFormProps {
  username: string
  language?: GameLanguage
  onSubmit: (settings: RoomSettings) => Promise<void>
  isSubmitting: boolean
  externalError?: string | null
}

const INPUT_CLASS =
  'w-full rounded-2xl border-2 border-slate-200 bg-sky-50/50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100'

type NumericSettingKey = 'maxPlayers' | 'rounds' | 'drawTime' | 'wordCount'

type NumericInputsState = Record<NumericSettingKey, string>

const NUMERIC_SETTING_FIELDS: ReadonlyArray<{
  key: NumericSettingKey
  label: string
}> = [
  { key: 'maxPlayers', label: 'Max players' },
  { key: 'rounds', label: 'Rounds' },
  { key: 'drawTime', label: 'Draw time' },
  { key: 'wordCount', label: 'Word count' },
]

function sanitizeNumericInput(rawValue: string): string {
  // Keep empty strings empty so clearing an input never turns into "0".
  if (rawValue === '') {
    return ''
  }
  // Remove redundant leading zeros on multi-digit integers (e.g. "05" -> "5", "060" -> "60").
  return rawValue.replace(/^0+(?=\d)/, '')
}

function parseStrictWholeNumber(rawValue: string): number | null {
  const trimmed = rawValue.trim()
  if (trimmed === '' || !/^-?\d+$/.test(trimmed)) {
    return null
  }
  const parsed = Number.parseInt(trimmed, 10)
  return Number.isSafeInteger(parsed) ? parsed : null
}

export function CreateRoomForm({
  username,
  language = DEFAULT_LANGUAGE,
  onSubmit,
  isSubmitting,
  externalError,
}: CreateRoomFormProps) {
  const [isPrivate, setIsPrivate] = useState<boolean>(
    DEFAULT_ROOM_SETTINGS.isPrivate,
  )
  const [progressiveHints, setProgressiveHints] = useState<boolean>(
    Boolean(DEFAULT_ROOM_SETTINGS.progressiveHints),
  )
  const [numericInputs, setNumericInputs] = useState<NumericInputsState>(() => ({
    maxPlayers: String(DEFAULT_ROOM_SETTINGS.maxPlayers),
    rounds: String(DEFAULT_ROOM_SETTINGS.rounds),
    drawTime: String(DEFAULT_ROOM_SETTINGS.drawTime),
    wordCount: String(DEFAULT_ROOM_SETTINGS.wordCount),
  }))
  const [localError, setLocalError] = useState<string | null>(null)

  const handleNumberChange = (field: NumericSettingKey, rawValue: string) => {
    const nextValue = sanitizeNumericInput(rawValue)
    setNumericInputs((prev) => ({
      ...prev,
      [field]: nextValue,
    }))
    setLocalError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)

    const usernameError = validateUsernameClient(username)
    if (usernameError) {
      setLocalError(usernameError)
      return
    }

    const parsedSettings = {} as Record<NumericSettingKey, number>

    for (const { key, label } of NUMERIC_SETTING_FIELDS) {
      const rawValue = numericInputs[key]
      const { min, max } = ROOM_LIMITS[key]

      if (rawValue.trim() === '') {
        setLocalError(`${label} is required and must be a whole number between ${min} and ${max}.`)
        return
      }

      const value = parseStrictWholeNumber(rawValue)
      if (value === null || !Number.isInteger(value) || value < min || value > max) {
        setLocalError(`${label} must be a whole number between ${min} and ${max}.`)
        return
      }

      parsedSettings[key] = value
    }

    await onSubmit({
      isPrivate,
      maxPlayers: parsedSettings.maxPlayers,
      rounds: parsedSettings.rounds,
      drawTime: parsedSettings.drawTime,
      wordCount: parsedSettings.wordCount,
      progressiveHints,
      language,
    })
  }

  const errorMessage = localError || externalError

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div>
        <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Room Visibility
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setIsPrivate(false)}
            aria-pressed={!isPrivate}
            className={`btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-bold ${
              !isPrivate
                ? 'border-sky-400 bg-sky-100 text-sky-900 shadow-[0_3px_0_0_#38bdf8]'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-slate-700'
            }`}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            Public
          </button>
          <button
            type="button"
            onClick={() => setIsPrivate(true)}
            aria-pressed={isPrivate}
            className={`btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm font-bold ${
              isPrivate
                ? 'border-violet-400 bg-violet-100 text-violet-900 shadow-[0_3px_0_0_#a78bfa]'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:text-slate-700'
            }`}
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            Private
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-slate-600">
            Max Players ({ROOM_LIMITS.maxPlayers.min}–{ROOM_LIMITS.maxPlayers.max})
          </span>
          <input
            type="number"
            name="maxPlayers"
            inputMode="numeric"
            step={1}
            min={ROOM_LIMITS.maxPlayers.min}
            max={ROOM_LIMITS.maxPlayers.max}
            value={numericInputs.maxPlayers}
            onChange={(e) => handleNumberChange('maxPlayers', e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-slate-600">
            Rounds ({ROOM_LIMITS.rounds.min}–{ROOM_LIMITS.rounds.max})
          </span>
          <input
            type="number"
            name="rounds"
            inputMode="numeric"
            step={1}
            min={ROOM_LIMITS.rounds.min}
            max={ROOM_LIMITS.rounds.max}
            value={numericInputs.rounds}
            onChange={(e) => handleNumberChange('rounds', e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-slate-600">
            Draw Time (s, {ROOM_LIMITS.drawTime.min}–{ROOM_LIMITS.drawTime.max})
          </span>
          <input
            type="number"
            name="drawTime"
            inputMode="numeric"
            step={1}
            min={ROOM_LIMITS.drawTime.min}
            max={ROOM_LIMITS.drawTime.max}
            value={numericInputs.drawTime}
            onChange={(e) => handleNumberChange('drawTime', e.target.value)}
            className={INPUT_CLASS}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-slate-600">
            Word Count ({ROOM_LIMITS.wordCount.min}–{ROOM_LIMITS.wordCount.max})
          </span>
          <input
            type="number"
            name="wordCount"
            inputMode="numeric"
            step={1}
            min={ROOM_LIMITS.wordCount.min}
            max={ROOM_LIMITS.wordCount.max}
            value={numericInputs.wordCount}
            onChange={(e) => handleNumberChange('wordCount', e.target.value)}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50/70 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-200/80 text-amber-800">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-800">
              Progressive Hints
            </p>
            <p className="text-[11px] font-semibold text-slate-500">
              Gradually reveal letters during each drawing turn
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={progressiveHints}
          aria-label="Toggle progressive hints"
          onClick={() => setProgressiveHints((prev) => !prev)}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-200 ${
            progressiveHints
              ? 'border-amber-500 bg-amber-400'
              : 'border-slate-300 bg-slate-200'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              progressiveHints ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {errorMessage && <Alert variant="error" message={errorMessage} />}

      <button
        type="submit"
        disabled={isSubmitting}
        className={`btn-3d flex w-full items-center justify-center gap-2 rounded-2xl border-b-[5px] px-5 py-3 text-lg font-bold text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-60 ${
          isPrivate
            ? 'border-blue-800 bg-gradient-to-b from-blue-400 to-blue-600 shadow-blue-200'
            : 'border-emerald-700 bg-gradient-to-b from-lime-400 via-emerald-500 to-green-600 shadow-emerald-200'
        }`}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Creating Room...
          </>
        ) : isPrivate ? (
          <>
            <Lock className="h-5 w-5" aria-hidden="true" />
            Create Private Room
          </>
        ) : (
          <>
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            Play — Create Room
          </>
        )}
      </button>
    </form>
  )
}
