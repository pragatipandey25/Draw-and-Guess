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
        <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500">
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
          className="w-full rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 px-4 py-3 text-center font-mono text-2xl font-bold uppercase tracking-[0.3em] text-slate-800 placeholder:text-slate-300 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100 read-only:opacity-85"
        />
      </label>

      {errorMessage && <Alert variant="error" message={errorMessage} />}

      <button
        type="submit"
        disabled={isSubmitting}
        className="btn-3d flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-3 text-base font-bold text-white shadow-md shadow-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Joining Room...
          </>
        ) : (
          <>
            <LogIn className="h-5 w-5" aria-hidden="true" />
            Join Room
          </>
        )}
      </button>
    </form>
  )
}
