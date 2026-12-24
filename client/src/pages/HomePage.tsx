import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brush,
  HelpCircle,
  KeyRound,
  PlusCircle,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo.tsx'
import { CreateRoomForm } from '../components/CreateRoomForm.tsx'
import { JoinRoomForm } from '../components/JoinRoomForm.tsx'
import { PlayerAvatar } from '../components/PlayerAvatar.tsx'
import { USERNAME_MAX_LENGTH } from '../constants/room.ts'
import { createRoom, joinRoom } from '../services/room.service.ts'
import type { RoomSettings } from '../types/index.ts'
import { getApiErrorMessage } from '../utils/errors.ts'
import {
  getSavedUsername,
  saveRoomSession,
  saveUsername,
} from '../utils/storage.ts'

const HOW_TO_PLAY_STEPS = [
  {
    icon: Sparkles,
    title: '1. Create or Join',
    desc: 'Pick a nickname and hop into a room using a 6-character code.',
    badge: 'bg-sky-100 text-sky-600',
  },
  {
    icon: Brush,
    title: '2. Sketch the Word',
    desc: 'On your turn, pick a secret word and draw it on the live canvas.',
    badge: 'bg-violet-100 text-violet-600',
  },
  {
    icon: HelpCircle,
    title: '3. Guess Fast',
    desc: 'Type your guesses before time runs out — faster guesses earn more points!',
    badge: 'bg-rose-100 text-rose-500',
  },
  {
    icon: Trophy,
    title: '4. Win the Crown',
    desc: 'Earn points as both guesser and drawer across all rounds to top the leaderboard.',
    badge: 'bg-amber-100 text-amber-600',
  },
] as const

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
    <main className="min-h-screen px-4 py-8 text-slate-800 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <header className="flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <p className="mt-3 max-w-lg text-base font-semibold text-slate-600 sm:text-lg">
            Sketch fast, guess faster, and laugh with friends in real-time!
          </p>
        </header>

        <section className="party-card mx-auto w-full max-w-lg p-5 sm:p-6">
          <label className="block">
            <span className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold text-slate-700">
              <User className="h-4 w-4 text-violet-500" aria-hidden="true" />
              Your Player Name
            </span>
            <div className="flex items-center gap-3">
              <PlayerAvatar
                name={username || '?'}
                seed={username.trim() || 'guest'}
                size="lg"
              />
              <input
                type="text"
                value={username}
                maxLength={USERNAME_MAX_LENGTH}
                placeholder="Enter your nickname..."
                autoComplete="nickname"
                onChange={(e) => handleUsernameChange(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl border-2 border-violet-200 bg-violet-50/50 px-4 py-3 text-base font-bold text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100"
              />
            </div>
            <span className="mt-2 block text-xs font-semibold text-slate-500">
              2–20 characters (letters, numbers, spaces, hyphens, underscores).
            </span>
          </label>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="party-card flex flex-col p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                <PlusCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">Create Room</h2>
                <p className="text-xs font-semibold text-slate-500">
                  Set your own rounds, timer, and word choices.
                </p>
              </div>
            </div>
            <CreateRoomForm
              username={username}
              onSubmit={handleCreateRoom}
              isSubmitting={isCreating}
              externalError={createError}
            />
          </section>

          <section className="party-card flex flex-col justify-between p-6">
            <div>
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                  <KeyRound className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Join Room</h2>
                  <p className="text-xs font-semibold text-slate-500">
                    Got a code from a friend? Jump right in!
                  </p>
                </div>
              </div>
              <JoinRoomForm
                username={username}
                onSubmit={handleJoinRoom}
                isSubmitting={isJoining}
                externalError={joinError}
              />
            </div>

            <div className="mt-6 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/80 p-4 text-xs font-semibold leading-relaxed text-amber-900">
              Invite friends by sharing the 6-character code from the lobby or
              copying the page link.
            </div>
          </section>
        </div>

        <section className="party-card p-6" aria-labelledby="how-to-play-heading">
          <h2
            id="how-to-play-heading"
            className="mb-4 text-center text-lg font-bold text-slate-800"
          >
            How to Play
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_TO_PLAY_STEPS.map(({ icon: Icon, title, desc, badge }) => (
              <div
                key={title}
                className="rounded-2xl border-2 border-slate-100 bg-slate-50/80 p-4"
              >
                <div
                  className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl ${badge}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">{title}</h3>
                <p className="mt-1 text-xs font-medium leading-relaxed text-slate-500">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
