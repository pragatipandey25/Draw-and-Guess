import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brush,
  Clock,
  Crown,
  Eye,
  Gamepad2,
  KeyRound,
  Languages,
  Lightbulb,
  MessageSquare,
  Smile,
  Sparkles,
  Trophy,
  Undo2,
  User,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { AvatarCustomizer } from '../components/AvatarCustomizer.tsx'
import { CartoonAvatarRow } from '../components/CartoonAvatarRow.tsx'
import { CreateRoomForm } from '../components/CreateRoomForm.tsx'
import { HomeDoodleWallpaper } from '../components/HomeDoodleWallpaper.tsx'
import { HowToPlayCard } from '../components/HowToPlayCard.tsx'
import { JoinRoomForm } from '../components/JoinRoomForm.tsx'
import {
  DEFAULT_LANGUAGE,
  ROOM_LIMITS,
  SUPPORTED_LANGUAGES,
  USERNAME_MAX_LENGTH,
} from '../constants/room.ts'
import { api } from '../services/api.ts'
import { createRoom, getRoomByCode, joinRoom } from '../services/room.service.ts'
import { getSocket } from '../services/socket.ts'
import type {
  AvatarConfig,
  GameLanguage,
  HealthResponse,
  RoomSettings,
} from '../types/index.ts'
import { getApiErrorMessage } from '../utils/errors.ts'
import {
  getSavedAvatar,
  getSavedUsername,
  saveAvatar,
  saveRoomSession,
  saveUsername,
} from '../utils/storage.ts'

type ServerStatus = 'checking' | 'online' | 'offline'

const REAL_FEATURES = [
  {
    icon: Users,
    title: 'Multiplayer Rooms',
    desc: 'Public & private invite codes',
    badge: 'bg-sky-100 text-sky-600',
  },
  {
    icon: Brush,
    title: 'Drawing Canvas',
    desc: 'Brush, colors, eraser & clear',
    badge: 'bg-violet-100 text-violet-600',
  },
  {
    icon: Undo2,
    title: 'Undo Drawing',
    desc: 'Stroke & clear-canvas undo',
    badge: 'bg-amber-100 text-amber-700',
  },
  {
    icon: Lightbulb,
    title: 'Progressive Hints',
    desc: 'Optional timed letter reveals',
    badge: 'bg-yellow-100 text-yellow-700',
  },
  {
    icon: MessageSquare,
    title: 'Live Chat & Guessing',
    desc: 'Instant match celebrations',
    badge: 'bg-emerald-100 text-emerald-600',
  },
  {
    icon: Trophy,
    title: 'Leaderboard & Scoring',
    desc: 'Speed bonuses & standings',
    badge: 'bg-rose-100 text-rose-500',
  },
  {
    icon: Languages,
    title: 'Five Languages',
    desc: 'EN, HI, ES, FR & DE',
    badge: 'bg-indigo-100 text-indigo-600',
  },
  {
    icon: Smile,
    title: 'Avatar Customization',
    desc: '15 colors, 8 eyes & 8 mouths',
    badge: 'bg-pink-100 text-pink-600',
  },
  {
    icon: Eye,
    title: 'Spectator Mode',
    desc: 'Watch live without playing',
    badge: 'bg-purple-100 text-purple-600',
  },
] as const

const ROOM_SPECS = [
  { label: 'Players', value: `${ROOM_LIMITS.maxPlayers.min}–${ROOM_LIMITS.maxPlayers.max}`, icon: Users, color: 'text-sky-700 bg-sky-50 border-sky-200/80' },
  { label: 'Rounds', value: `${ROOM_LIMITS.rounds.min}–${ROOM_LIMITS.rounds.max}`, icon: Crown, color: 'text-amber-700 bg-amber-50 border-amber-200/80' },
  { label: 'Draw', value: `${ROOM_LIMITS.drawTime.min}–${ROOM_LIMITS.drawTime.max}s`, icon: Clock, color: 'text-rose-700 bg-rose-50 border-rose-200/80' },
  { label: 'Words', value: `${ROOM_LIMITS.wordCount.min}–${ROOM_LIMITS.wordCount.max}`, icon: Sparkles, color: 'text-violet-700 bg-violet-50 border-violet-200/80' },
] as const

const LOGO_LETTERS = [
  { ch: 'D', color: '#ff5c5c', rot: '-4deg' },
  { ch: 'r', color: '#ff922b', rot: '2deg' },
  { ch: 'a', color: '#ffd43b', rot: '-2deg' },
  { ch: 'w', color: '#51cf66', rot: '3deg' },
  { ch: ' ', color: 'transparent', rot: '0deg' },
  { ch: '&', color: '#74c0fc', rot: '-3deg' },
  { ch: ' ', color: 'transparent', rot: '0deg' },
  { ch: 'G', color: '#b197fc', rot: '2deg' },
  { ch: 'u', color: '#ff8787', rot: '-3deg' },
  { ch: 'e', color: '#ffd43b', rot: '2deg' },
  { ch: 's', color: '#63e6be', rot: '-2deg' },
  { ch: 's', color: '#ff6b9d', rot: '4deg' },
] as const

export function HomePage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState<string>(() => getSavedUsername())
  const [avatar, setAvatar] = useState<AvatarConfig>(() => getSavedAvatar())
  const [language, setLanguage] = useState<GameLanguage>(DEFAULT_LANGUAGE)
  const [isSpectator, setIsSpectator] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isJoining, setIsJoining] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [serverStatus, setServerStatus] = useState<ServerStatus>('checking')

  useEffect(() => {
    let active = true
    const socket = getSocket()

    const checkServer = async () => {
      try {
        const { data } = await api.get<HealthResponse>('/health')
        if (!active) return
        setServerStatus(data.status === 'ok' && data.database === 'connected' ? 'online' : 'offline')
      } catch {
        if (!active) return
        setServerStatus(socket.connected ? 'online' : 'offline')
      }
    }

    const handleConnect = () => {
      if (active) setServerStatus('online')
    }
    const handleDisconnect = () => {
      if (active) void checkServer()
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    void checkServer()

    return () => {
      active = false
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
    }
  }, [])

  const handleUsernameChange = (value: string) => {
    setUsername(value)
    saveUsername(value)
    setCreateError(null)
    setJoinError(null)
  }

  const handleAvatarChange = (next: AvatarConfig) => {
    setAvatar(next)
    saveAvatar(next)
  }

  const handleCreateRoom = async (settings: RoomSettings) => {
    setCreateError(null)
    setIsCreating(true)
    try {
      const result = await createRoom({
        username: username.trim(),
        avatar,
        settings: { ...settings, language },
      })
      saveRoomSession(result.room.code, {
        playerId: result.player.playerId,
        username: result.player.username,
        avatar: result.player.avatar ?? avatar,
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
      if (isSpectator) {
        const room = await getRoomByCode(code)
        saveRoomSession(room.code, {
          playerId: '',
          username: username.trim(),
          avatar,
          isSpectator: true,
        })
        if (room.status === 'started' || room.status === 'finished') {
          navigate(`/room/${room.code}/game`)
        } else {
          navigate(`/room/${room.code}`)
        }
        return
      }

      const result = await joinRoom({
        code,
        username: username.trim(),
        avatar,
      })
      saveRoomSession(result.room.code, {
        playerId: result.player.playerId,
        username: result.player.username,
        avatar: result.player.avatar ?? avatar,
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

  const trimmedName = username.trim()

  const statusPill = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold shadow-sm ring-2 ring-white/40 backdrop-blur-xs ${
        serverStatus === 'online'
          ? 'bg-emerald-500/90 text-white'
          : serverStatus === 'offline'
            ? 'bg-rose-500/90 text-white'
            : 'bg-amber-400/90 text-amber-950'
      }`}
    >
      {serverStatus === 'offline' ? (
        <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {serverStatus === 'online'
        ? 'Live server connected'
        : serverStatus === 'offline'
          ? 'Server offline'
          : 'Checking server...'}
    </span>
  )

  return (
    <div id="top" className="home-hero-bg relative min-h-screen overflow-x-clip text-slate-800">
      <HomeDoodleWallpaper />

      <div className="relative z-10 flex min-h-screen flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-8 pt-6 sm:px-6 sm:pt-8">
          {/* Hero branding */}
          <section className="flex flex-col items-center text-center">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <h1
                aria-label="Draw & Guess"
                className="hero-wordmark-shadow font-display flex flex-wrap items-center justify-center text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.6rem]"
              >
                {LOGO_LETTERS.map((item, idx) =>
                  item.ch === ' ' ? (
                    <span key={idx} className="inline-block w-2.5 sm:w-4" />
                  ) : (
                    <span
                      key={idx}
                      style={{
                        color: item.color,
                        transform: `rotate(${item.rot})`,
                        WebkitTextStroke: '2.5px #0f172a',
                        paintOrder: 'stroke fill',
                      }}
                      className="inline-block transition-transform duration-150 hover:scale-110"
                    >
                      {item.ch}
                    </span>
                  ),
                )}
              </h1>
              <span
                aria-hidden="true"
                style={{ '--float-rot': '12deg' } as React.CSSProperties}
                className="float-soft hidden h-12 w-12 items-center justify-center rounded-2xl border-3 border-slate-900 bg-amber-300 text-slate-900 shadow-[0_5px_0_0_rgba(15,23,42,0.28)] sm:flex"
              >
                <Brush className="h-6 w-6" />
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-1 font-display text-sm font-bold text-white ring-1 ring-white/35 backdrop-blur-xs sm:text-base">
                <Sparkles className="h-4 w-4 text-amber-200" aria-hidden="true" />
                Draw it. Guess it. Win it!
              </p>
              {statusPill}
            </div>

            <p className="mt-1.5 max-w-2xl text-sm font-semibold text-sky-50">
              Sketch fast, type wild guesses, and race your friends in a live
              multiplayer drawing room.
            </p>

            <div className="mt-3">
              <CartoonAvatarRow />
            </div>
          </section>

          {/* Main unified setup card — strict order: Nickname -> Avatar -> Language -> Settings -> Hints -> Create -> Join -> Spectator */}
          <section
            aria-label="Player setup and room dashboard"
            className="home-glass-card mx-auto mt-4 w-full max-w-[600px] overflow-hidden"
          >
            <div className="space-y-4 p-5 sm:p-6">
              {/* 1. Nickname */}
              <div className="space-y-1.5">
                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-slate-600">
                      <User className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                      {trimmedName
                        ? `Ready to draw, ${trimmedName}?`
                        : 'Nickname'}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                      No Sign-Up
                    </span>
                  </span>
                  <input
                    type="text"
                    value={username}
                    maxLength={USERNAME_MAX_LENGTH}
                    placeholder="Enter your nickname..."
                    autoComplete="nickname"
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    className="w-full rounded-2xl border-2 border-violet-200 bg-white px-4 py-2.5 text-base font-bold text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                  />
                </label>
                <p className="text-[11px] font-semibold text-slate-500">
                  2–20 characters (letters, numbers, spaces, hyphens, underscores).
                </p>
              </div>

              {/* 2. Avatar preview & customization */}
              <AvatarCustomizer
                username={username}
                avatar={avatar}
                onChange={handleAvatarChange}
              />

              {/* 3. Language selector */}
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  <Languages className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                  Game Language
                </span>
                <select
                  value={language}
                  aria-label="Game Language"
                  onChange={(e) => setLanguage(e.target.value as GameLanguage)}
                  className="w-full cursor-pointer rounded-2xl border-2 border-sky-200 bg-sky-50/50 px-4 py-2.5 text-sm font-bold text-slate-800 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                      {lang.nativeLabel !== lang.label
                        ? ` (${lang.nativeLabel})`
                        : ''}
                    </option>
                  ))}
                </select>
              </label>

              {/* 4. Room creation settings, 5. Progressive Hints toggle, 6. Create Room button */}
              <CreateRoomForm
                username={username}
                language={language}
                onSubmit={handleCreateRoom}
                isSubmitting={isCreating}
                externalError={createError}
              />

              {/* 7. Join Existing Room panel & 8. Join as Spectator checkbox */}
              <div className="space-y-3 rounded-2xl border-2 border-sky-100 bg-gradient-to-b from-sky-50/80 to-indigo-50/50 p-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-sky-600" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-slate-800">
                    Join a Friend&apos;s Room with a Code
                  </h2>
                </div>

                <JoinRoomForm
                  username={username}
                  onSubmit={handleJoinRoom}
                  isSubmitting={isJoining}
                  externalError={joinError}
                  showSpectatorOption
                  isSpectator={isSpectator}
                  onSpectatorChange={setIsSpectator}
                />
              </div>
            </div>
          </section>

          {/* Compact Game Information Section */}
          <section
            aria-label="About, features, and how to play"
            className="mx-auto mt-6 w-full max-w-5xl space-y-4"
          >
            {/* 1. About the Game */}
            <article
              id="about"
              className="home-info-card flex flex-col gap-3 px-4 py-3.5 sm:px-5 sm:py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white shadow-xs">
                  <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-800">
                    About the Game
                  </h2>
                  <p className="mt-0.5 max-w-xl text-xs font-semibold leading-relaxed text-slate-600 sm:text-[13px]">
                    Draw &amp; Guess is a live multiplayer drawing and guessing
                    game right in your browser. Take turns sketching secret
                    words while friends race to guess — top score wins!
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-1.5 lg:justify-end">
                {ROOM_SPECS.map(({ label, value, icon: Icon, color }) => (
                  <span
                    key={label}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${color}`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    <span className="text-slate-800">{value}</span>
                    <span className="opacity-80">{label}</span>
                  </span>
                ))}
              </div>
            </article>

            {/* 2. Game Features (compact 9-feature icon grid) */}
            <article
              id="features"
              className="home-info-card overflow-hidden"
            >
              <div className="flex items-center gap-2 border-b border-emerald-100/90 bg-gradient-to-r from-emerald-50/90 to-teal-50/60 px-4 py-2.5 sm:px-5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-800">
                  Game Features
                </h2>
              </div>

              <ul className="grid grid-cols-1 gap-2.5 p-4 min-[420px]:grid-cols-2 sm:p-5 md:grid-cols-3 lg:gap-3">
                {REAL_FEATURES.map(({ icon: Icon, title, desc, badge }) => (
                  <li
                    key={title}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/65 px-3 py-2.5 transition-colors hover:border-slate-300/80 hover:bg-white"
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${badge}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-xs font-extrabold text-slate-800">
                        {title}
                      </h3>
                      <p className="truncate text-[11px] font-semibold text-slate-500">
                        {desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            {/* 3. How to Play (compact responsive 5-step timeline) */}
            <HowToPlayCard />
          </section>
        </main>
      </div>
    </div>
  )
}
