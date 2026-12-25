# Draw & Guess — Frontend (`client/`)

React + TypeScript + Vite frontend for **Draw & Guess**, a real-time multiplayer drawing and guessing game.

For full project features, live demo links, room rules, backend setup, MongoDB Atlas configuration, deployment instructions, and architecture details, see the [root README.md](../README.md) and [ARCHITECTURE.md](../ARCHITECTURE.md).

## Stack

- React 19, TypeScript, Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router v7
- Socket.IO Client 4.8 & Axios
- Lucide React & HTML5 Canvas API

## Requirements

- Node.js `^20.19.0 || >=22.12.0`

## Setup & Commands

```bash
npm install
cp .env.example .env
```

```bash
npm run dev         # Start Vite dev server (default http://localhost:5173)
npm run lint        # Run ESLint
npm run type-check  # Run TypeScript check (tsc -b)
npm run build       # Type-check and build production bundle to dist/
npm run preview     # Preview production build locally
```

## Environment Variables

Configure in `client/.env` (never place secrets in `VITE_*` variables):

- `VITE_API_URL` — Backend REST API base URL (dev default: `http://localhost:5000/api`)
- `VITE_SOCKET_URL` — Backend Socket.IO origin URL (dev default: `http://localhost:5000`)

Production builds fail fast if either variable is missing. `vercel.json` handles SPA route rewrites for `/room/:code` and `/room/:code/game`.
