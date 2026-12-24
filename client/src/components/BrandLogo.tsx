import { Palette } from 'lucide-react'

interface BrandLogoProps {
  size?: 'sm' | 'lg'
}

export function BrandLogo({ size = 'lg' }: BrandLogoProps) {
  if (size === 'sm') {
    return (
      <div className="inline-flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 via-violet-500 to-rose-400 text-white shadow-md shadow-sky-200 ring-2 ring-white">
          <Palette className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="font-display text-xl font-bold tracking-tight text-slate-800">
          Draw <span className="text-sky-500">&amp;</span>{' '}
          <span className="text-rose-500">Guess</span>
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative mb-4">
        <div className="flex h-20 w-20 -rotate-3 items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-sky-400 via-violet-500 to-rose-400 text-white shadow-xl shadow-violet-200/80 ring-4 ring-white">
          <Palette className="h-10 w-10" aria-hidden="true" />
        </div>
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 flex h-7 w-7 rotate-12 items-center justify-center rounded-full bg-amber-300 text-xs font-extrabold text-amber-900 shadow ring-2 ring-white"
        >
          ★
        </span>
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -left-2 h-5 w-5 rounded-full bg-emerald-400 shadow ring-2 ring-white"
        />
      </div>
      <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
        <span className="bg-gradient-to-r from-sky-500 via-violet-500 to-rose-500 bg-clip-text text-transparent">
          Draw &amp; Guess
        </span>
      </h1>
    </div>
  )
}
