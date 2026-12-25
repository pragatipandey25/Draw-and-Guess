import { useState, type FormEvent } from 'react'
import { Eye, Loader2, LogIn } from 'lucide-react'
import {
  normalizeRoomCodeInput,
  ROOM_CODE_LENGTH,
  ROOM_CODE_REGEX,
  validateUsernameClient,
} from '../constants/room.ts'
import { Alert } from './Alert.tsx'

interface JoinRoomFormProps {
  username: string
  initialCode?: string
  onSubmit: (code: string) => Promise<void>
  isSubmitting: boolean
  externalError?: string | null
  readOnlyCode?: boolean
  showSpectatorOption?: boolean
  isSpectator?: boolean
  onSpectatorChange?: (checked: boolean) => void
}

export function JoinRoomForm({
  username,
  initialCode = '',
  onSubmit,
  isSubmitting,
  externalError,
  readOnlyCode = false,
  showSpectatorOption = false,
  isSpectator = false,
  onSpectatorChange,
}: JoinRoomFormProps) {
  const [code, setCode] = useState(() => normalizeRoomCodeInput(initialCode))
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)

    const usernameError = validateUsernameClient(username)
    if (usernameError) {
      setLocalError(usernameError)
      return
    }

    const normalized = normalizeRoomCodeInput(code)
    if (!ROOM_CODE_REGEX.test(normalized)) {
      setLocalError(
        `Enter a valid ${ROOM_CODE_LENGTH}-character alphanumeric room code.`,
      )
      return
    }

    await onSubmit(normalized)
  }

  const errorMessage = localError || externalError

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
        <label className="block flex-1">
          <span className="sr-only">Room Code</span>
          <input
            type="text"
            value={code}
            readOnly={readOnlyCode}
            maxLength={ROOM_CODE_LENGTH}
            placeholder="E.G. K7M4PX"
            autoComplete="off"
            onChange={(e) => {
              setCode(normalizeRoomCodeInput(e.target.value))
              setLocalError(null)
            }}
            className="w-full rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 px-4 py-2.5 text-center font-mono text-lg font-bold uppercase tracking-[0.22em] text-slate-800 placeholder:text-slate-300 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100 read-only:opacity-85"
          />
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`btn-3d inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border-b-[4px] px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:cursor-not-allowed disabled:opacity-60 ${
            isSpectator
              ? 'border-violet-800 bg-gradient-to-b from-violet-400 to-violet-600 shadow-violet-200'
              : 'border-sky-800 bg-gradient-to-b from-sky-400 to-blue-600 shadow-sky-200'
          }`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Joining...
            </>
          ) : isSpectator ? (
            <>
              <Eye className="h-4 w-4" aria-hidden="true" />
              Spectate
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Join
            </>
          )}
        </button>
      </div>

      {showSpectatorOption && onSpectatorChange && (
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border-2 border-violet-100 bg-violet-50/60 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50">
          <input
            type="checkbox"
            checked={isSpectator}
            onChange={(e) => onSpectatorChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-violet-600 accent-violet-600"
          />
          <Eye className="h-3.5 w-3.5 shrink-0 text-violet-500" aria-hidden="true" />
          <span>
            Join as Spectator{' '}
            <span className="font-semibold text-slate-500">
              (watch without drawing or guessing)
            </span>
          </span>
        </label>
      )}

      {errorMessage && <Alert variant="error" message={errorMessage} />}
    </form>
  )
}
