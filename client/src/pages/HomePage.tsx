import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brush, User } from 'lucide-react'
import { CreateRoomForm } from '../components/CreateRoomForm.tsx'
import { JoinRoomForm } from '../components/JoinRoomForm.tsx'
import { USERNAME_MAX_LENGTH } from '../constants/room.ts'
import { createRoom, joinRoom } from '../services/room.service.ts'
import type { RoomSettings } from '../types/index.ts'
import { getApiErrorMessage } from '../utils/errors.ts'
import { getSavedUsername, saveRoomSession, saveUsername } from '../utils/storage.ts'

export function HomePage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState<string>(() => getSavedUsername())
  const [isCreating, setIsCreating] = useState(false)
  const [isJoining, setIsJoining] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  const handleUsernameChange = (value: string) => {
    setUsername(value)
    saveUsername(value)
    setCreateError(null)
    setJoinError(null)
  }

  const handleCreateRoom = async (settings: RoomSettings) => {
    setCreateError(null)
    setIsCreating(true)
    try {
      const result = await createRoom({
        username: username.trim(),
        settings,
      })
      saveRoomSession(result.room.code, {
        playerId: result.player.playerId,
        username: result.player.username,
      })
      navigate(`/room/${result.room.code}`)
    } catch (error) {
      setCreateError(
        getApiErrorMessage(error, 'Failed to create room. Please try again.'),
      )
    } finally {
      setIsCreating(false)
    }
  }

  const handleJoinRoom = async (code: string) => {
    setJoinError(null)
    setIsJoining(true)
    try {
      const result = await joinRoom({
        code,
        username: username.trim(),
      })
      saveRoomSession(result.room.code, {
        playerId: result.player.playerId,
        username: result.player.username,
      })
      navigate(`/room/${result.room.code}`)
    } catch (error) {
      setJoinError(
        getApiErrorMessage(error, 'Failed to join room. Please try again.'),
      )
    } finally {
      setIsJoining(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:px-6 sm:py-14">
      <div className="mx-auto w-full max-w-5xl space-y-8">
        <header className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <Brush className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Draw &amp; Guess
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Pick a username, then create a new multiplayer room or join an
            existing lobby with a 6-character code.
          </p>
        </header>

        <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
              <User className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              Your Username
            </span>
            <input
              type="text"
              value={username}
              maxLength={USERNAME_MAX_LENGTH}
              placeholder="Enter your nickname"
              autoComplete="nickname"
              onChange={(e) => handleUsernameChange(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
            <span className="mt-1.5 block text-xs text-slate-400">
              2–20 characters (letters, numbers, spaces, hyphens, underscores).
            </span>
          </label>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-white">Create Room</h2>
              <p className="mt-1 text-xs text-slate-400">
                Configure room visibility, player cap, rounds, draw time, and
                word count.
              </p>
            </div>
            <CreateRoomForm
              username={username}
              onSubmit={handleCreateRoom}
              isSubmitting={isCreating}
              externalError={createError}
            />
          </section>

          <section className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-white">Join Room</h2>
              <p className="mt-1 text-xs text-slate-400">
                Have a room code from a friend? Enter it below to join their
                lobby.
              </p>
            </div>
            <JoinRoomForm
              username={username}
              onSubmit={handleJoinRoom}
              isSubmitting={isJoining}
              externalError={joinError}
            />
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-xs leading-relaxed text-slate-400">
              Share your 6-character code once you enter the lobby. Players can
              mark themselves ready while waiting for the host to start.
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
