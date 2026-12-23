import { Loader2, Sparkles } from 'lucide-react'

interface WordChoicePanelProps {
  options: string[]
  timeRemaining: number
  isSelecting: boolean
  onSelect: (word: string) => void
}

export function WordChoicePanel({
  options,
  timeRemaining,
  isSelecting,
  onSelect,
}: WordChoicePanelProps) {
  return (
    <div className="space-y-4 text-center">
      <div className="flex flex-col items-center gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-white">Choose a word to draw</h2>
        <p className="text-sm text-slate-400">
          Only you can see these options. Auto-selecting in{' '}
          <span className="font-mono font-semibold text-amber-300">
            {timeRemaining}s
          </span>
          .
        </p>
      </div>

      {options.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading your word options...
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {options.map((word) => (
            <button
              key={word}
              type="button"
              disabled={isSelecting}
              onClick={() => onSelect(word)}
              className="rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-5 py-3 text-base font-semibold capitalize text-white transition hover:border-indigo-400 hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {word}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
