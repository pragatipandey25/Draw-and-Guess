import { Brush, HelpCircle, Sparkles, Trophy, User, Users } from 'lucide-react'

const STEPS = [
  {
    icon: User,
    label: 'Choose your nickname and avatar.',
    tone: 'bg-violet-100 text-violet-600 ring-violet-200/80',
  },
  {
    icon: Users,
    label: 'Create or join a room.',
    tone: 'bg-sky-100 text-sky-600 ring-sky-200/80',
  },
  {
    icon: Sparkles,
    label: 'Select a word on your turn.',
    tone: 'bg-amber-100 text-amber-700 ring-amber-200/80',
  },
  {
    icon: Brush,
    label: 'Draw while others guess.',
    tone: 'bg-rose-100 text-rose-600 ring-rose-200/80',
  },
  {
    icon: Trophy,
    label: 'Earn points and win!',
    tone: 'bg-emerald-100 text-emerald-600 ring-emerald-200/80',
  },
] as const

export function HowToPlayCard() {
  return (
    <article
      id="how-to-play"
      className="home-info-card overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100/90 bg-gradient-to-r from-amber-50/90 to-orange-50/60 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-amber-950 shadow-xs">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-800">How to Play</h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600">
          <span className="rounded-full bg-white/90 px-2.5 py-0.5 ring-1 ring-amber-200/80">
            Guess: <span className="font-mono text-emerald-700">100 + time left</span>
          </span>
          <span className="rounded-full bg-white/90 px-2.5 py-0.5 ring-1 ring-amber-200/80">
            Drawer: <span className="font-mono text-sky-700">+50 / guesser</span>
          </span>
        </div>
      </div>

      <ol className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5 md:grid-cols-3 lg:grid-cols-5 lg:gap-3">
        {STEPS.map(({ icon: Icon, label, tone }, idx) => (
          <li
            key={label}
            className="relative flex items-center gap-3 rounded-xl border border-slate-200/75 bg-slate-50/70 px-3 py-2.5 lg:flex-col lg:items-start lg:gap-2 lg:px-3.5 lg:py-3"
          >
            <div className="flex shrink-0 items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 font-display text-[11px] font-bold text-white">
                {idx + 1}
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ring-1 ${tone}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-xs font-bold leading-snug text-slate-700">
              {label}
            </p>
          </li>
        ))}
      </ol>
    </article>
  )
}
