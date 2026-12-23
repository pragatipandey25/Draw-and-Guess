import { useState, type FormEvent } from 'react'
import { Globe, Loader2, Lock, PlusCircle } from 'lucide-react'
import {
  DEFAULT_ROOM_SETTINGS,
  ROOM_LIMITS,
  validateUsernameClient,
} from '../constants/room.ts'
import type { RoomSettings } from '../types/index.ts'
import { Alert } from './Alert.tsx'

interface CreateRoomFormProps {
  username: string
  onSubmit: (settings: RoomSettings) => Promise<void>
  isSubmitting: boolean
  externalError?: string | null
}

export function CreateRoomForm({
  username,
  onSubmit,
  isSubmitting,
  externalError,
}: CreateRoomFormProps) {
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_ROOM_SETTINGS)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleNumberChange = (
    field: 'maxPlayers' | 'rounds' | 'drawTime' | 'wordCount',
    rawValue: string,
  ) => {
    const parsed = Number(rawValue)
    setSettings((prev) => ({
      ...prev,
      [field]: Number.isNaN(parsed) ? 0 : parsed,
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

    const checks: Array<{
      key: 'maxPlayers' | 'rounds' | 'drawTime' | 'wordCount'
      label: string
    }> = [
      { key: 'maxPlayers', label: 'Max players' },
      { key: 'rounds', label: 'Rounds' },
      { key: 'drawTime', label: 'Draw time' },
      { key: 'wordCount', label: 'Word count' },
    ]

    for (const { key, label } of checks) {
      const value = settings[key]
      const { min, max } = ROOM_LIMITS[key]
      if (!Number.isInteger(value) || value < min || value > max) {
        setLocalError(`${label} must be a whole number between ${min} and ${max}.`)
        return
      }
    }

    await onSubmit(settings)
  }

  const errorMessage = localError || externalError

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <span className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">
          Room Visibility
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setSettings((prev) => ({ ...prev, isPrivate: false }))}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
              !settings.isPrivate
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            Public
          </button>
          <button
            type="button"
            onClick={() => setSettings((prev) => ({ ...prev, isPrivate: true }))}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
              settings.isPrivate
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            Private
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">
            Max Players ({ROOM_LIMITS.maxPlayers.min}–{ROOM_LIMITS.maxPlayers.max})
          </span>
          <input
            type="number"
            min={ROOM_LIMITS.maxPlayers.min}
            max={ROOM_LIMITS.maxPlayers.max}
            value={settings.maxPlayers}
            onChange={(e) => handleNumberChange('maxPlayers', e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">
            Rounds ({ROOM_LIMITS.rounds.min}–{ROOM_LIMITS.rounds.max})
          </span>
          <input
            type="number"
            min={ROOM_LIMITS.rounds.min}
            max={ROOM_LIMITS.rounds.max}
            value={settings.rounds}
            onChange={(e) => handleNumberChange('rounds', e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">
            Draw Time (sec, {ROOM_LIMITS.drawTime.min}–{ROOM_LIMITS.drawTime.max})
          </span>
          <input
            type="number"
            min={ROOM_LIMITS.drawTime.min}
            max={ROOM_LIMITS.drawTime.max}
            value={settings.drawTime}
            onChange={(e) => handleNumberChange('drawTime', e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">
            Word Count ({ROOM_LIMITS.wordCount.min}–{ROOM_LIMITS.wordCount.max})
          </span>
          <input
            type="number"
            min={ROOM_LIMITS.wordCount.min}
            max={ROOM_LIMITS.wordCount.max}
            value={settings.wordCount}
            onChange={(e) => handleNumberChange('wordCount', e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </label>
      </div>

      {errorMessage && <Alert variant="error" message={errorMessage} />}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Creating Room...
          </>
        ) : (
          <>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Create Room
          </>
        )}
      </button>
    </form>
  )
}
