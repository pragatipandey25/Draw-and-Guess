import { Brush, Server, Layers } from 'lucide-react'

export function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-16 text-slate-100">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <Brush className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Draw &amp; Guess
            </h1>
            <p className="text-sm text-slate-400">
              Full-stack multiplayer drawing and guessing game
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-slate-300">
          Project scaffolding is configured with React, TypeScript, Vite,
          Tailwind CSS, React Router, Lucide React, and prepared clients for
          Express REST API and Socket.IO real-time communication.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-white">
              <Layers className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              Frontend Ready
            </div>
            <p className="text-xs text-slate-400">
              Modular structure for components, pages, routes, hooks, services,
              types, and utilities.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-white">
              <Server className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Backend Ready
            </div>
            <p className="text-xs text-slate-400">
              Express, Socket.IO, Mongoose, CORS, and dotenv configured in the
              separate server directory.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
