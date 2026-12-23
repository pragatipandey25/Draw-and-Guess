import { useState, type FormEvent } from 'react'
import { Loader2, LogIn } from 'lucide-react'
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
}

export function JoinRoomForm({
  username,
  initialCode = '',
  onSubmit,
  isSubmitting,
  externalError,
  readOnlyCode = false,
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-slate-300">
          Room Code
        </span>
        <input
          type="text"
          value={code}
          readOnly={readOnlyCode}
          maxLength={ROOM_CODE_LENGTH}
          placeholder="AB23CD"
          autoComplete="off"
          onChange={(e) => {
            setCode(normalizeRoomCodeInput(e.target.value))
            setLocalError(null)
          }}
          className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-center font-mono text-lg font-semibold uppercase tracking-[0.28em] text-white placeholder:text-slate-600 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 read-only:opacity-80"
        />
      </label>

      {errorMessage && <Alert variant="error" message={errorMessage} />}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Joining Room...
          </>
        ) : (
          <>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Join Room
          </>
        )}
      </button>
    </form>
  )
}
