import { Loader2, Sparkles } from 'lucide-react'

interface WordChoicePanelProps {
  options: string[]
  timeRemaining: number
  isSelecting: boolean
  onSelect: (word: string) => void
}

const OPTION_STYLES = [
  'border-sky-600 bg-sky-500 text-white shadow-sky-200',
  'border-violet-600 bg-violet-500 text-white shadow-violet-200',
  'border-rose-600 bg-rose-500 text-white shadow-rose-200',
  'border-emerald-600 bg-emerald-500 text-white shadow-emerald-200',
  'border-amber-600 bg-amber-400 text-amber-950 shadow-amber-200',
] as const

export function WordChoicePanel({
  options,
  timeRemaining,
  isSelecting,
  onSelect,
}: WordChoicePanelProps) {
  return (
    <div className="space-y-5 py-6 text-center">
      <div className="flex flex-col items-center gap-2">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 text-white shadow-md shadow-amber-200 ring-4 ring-white">
          <Sparkles className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">
          Choose a word to draw!
        </h2>
        <p className="text-sm font-semibold text-slate-500">
          Only you can see these options. Auto-picking in{' '}
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-800">
            {timeRemaining}s
          </span>
        </p>
      </div>

      {options.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-4 text-sm font-semibold text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-violet-500" aria-hidden="true" />
          Loading your word options...
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {options.map((word, index) => (
            <button
              key={word}
              type="button"
              disabled={isSelecting}
              onClick={() => onSelect(word)}
              className={`btn-3d rounded-2xl border-b-4 px-6 py-3.5 text-lg font-bold capitalize shadow-md disabled:cursor-not-allowed disabled:opacity-60 ${OPTION_STYLES[index % OPTION_STYLES.length]}`}
            >
              {word}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
