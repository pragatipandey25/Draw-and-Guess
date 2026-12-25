# Draw & Guess

A real-time multiplayer drawing and guessing game inspired by Skribbl.io, built with React, TypeScript, Express, Socket.IO, and MongoDB. Players create or join private/public code-based rooms, take turns sketching secret words on a shared HTML5 canvas, race to guess correctly in chat, and compete on a live server-authoritative leaderboard.

**Play Live:** [https://draw-and-guess-pi.vercel.app/](https://draw-and-guess-pi.vercel.app/)

---

## Live Demo

- **Frontend (Vercel):** https://draw-and-guess-pi.vercel.app/
- **Backend Health (Render):** https://draw-and-guess-icxp.onrender.com/api/health
- **GitHub Repository:** https://github.com/pragatipandey25/Draw-and-Guess

> **Note:** The backend runs on Render's free tier, so the first request after inactivity may take a short time to wake up.

---

## Features

- **Multiplayer Room Management:** Create and join rooms using unique 6-character alphanumeric room codes.
- **Lobby & Ready System:** Live player list, host indicator, ready/unready toggling, room settings summary, and host-controlled game start (minimum 2 players).
- **Turn-Based Gameplay:** Random drawer selection with full rotation before repeats, 15-second word selection phase, and automatic word selection if the drawer times out.
- **Word Choices & Categories:** Configurable 1–5 word options per turn sourced from six English categories (`Animals`, `Food & Drink`, `Objects`, `Nature`, `Sports & Hobbies`, `Vehicles & Places`) plus four additional language word banks.
- **Real-Time HTML5 Canvas Drawing:** Synchronized stroke streaming over Socket.IO with pencil, 11 preset colors + custom color picker, brush size presets (`3`, `6`, `12`, `20`, `32`) and slider (`1–40px`), and eraser.
- **Stroke-Level Undo & Reversible Clear:** Server-authoritative undo removes one complete pointer gesture at a time, and clearing the canvas is reversible (up to 10 retained clear snapshots).
- **Real-Time Chat & Word Guessing:** Separate validated and rate-limited chat and guess feeds with Unicode-aware matching (accent-friendly for Latin scripts and matra/halant/nukta-preserving for Hindi).
- **Optional Progressive Hints:** Host-configurable toggle (default: off) that gradually reveals unrevealed graphemes during a drawing turn without ever revealing the complete word.
- **Multilingual Word Banks (5 Languages):** English (120 words), Hindi (90 words), Spanish (90 words), French (90 words), and German (90 words).
- **Server-Authoritative Scoring & Leaderboards:** Transparent points calculation persisted in MongoDB, live standings during gameplay, round-end summaries, and dedicated single-winner or tied-winner completion screens.
- **Avatar Customization:** 15 colors, 8 eye styles, and 8 mouth styles with live preview, randomizer, server-side validation, and MongoDB persistence.
- **Spectator Mode:** Read-only spectators can watch drawing, chat, and game progress without occupying a player slot or receiving secret words.
- **Reconnection & State Sync:** Session-backed identity restoration with verified socket re-binding, canvas/chat/guess history recovery, and a 10-second drawer disconnect grace period.
- **Responsive UI:** Designed for desktop (`1440px`), tablet (`768px`), and mobile (`375px`) viewports.

---

## Technology Stack

### Frontend (`client/`)

| Package / Tool | Version | Role |
| --- | --- | --- |
| React | `^19.3.1` | UI rendering |
| TypeScript | `~6.0.3` | Static typing |
| Vite | `^8.4.5` | Dev server & production bundler |
| Tailwind CSS (`@tailwindcss/vite`) | `^4.3.5` | Utility-first styling |
| React Router (`react-router-dom`) | `^7.18.8` | Client-side routing |
| Socket.IO Client | `^4.8.4` | Real-time bidirectional events |
| Axios | `^1.23.0` | REST API client |
| Lucide React | `^1.96.0` | UI icons |
| HTML5 Canvas API | Built-in | Drawing surface |

### Backend (`server/`)

| Package / Tool | Version | Role |
| --- | --- | --- |
| Node.js | `>=20.19.0` | Runtime |
| Express | `^5.3.0` | REST API framework |
| TypeScript | `^7.1.2` | Static typing |
| Socket.IO | `^4.8.4` | Real-time room communication |
| Mongoose | `^9.13.6` | MongoDB ODM |
| MongoDB (Atlas) | Cloud | Room, player, avatar & score persistence |
| CORS | `^2.8.6` | Origin-restricted cross-origin requests |
| dotenv | `^18.0.10` | Environment variable loading |

### Node.js Engine Requirements

- **Server (`server/package.json`):** `>=20.19.0`
- **Client (`client/package.json`):** `^20.19.0 || >=22.12.0`

---

## Screenshots

| Homepage (Desktop) | Lobby (Desktop) |
| --- | --- |
| ![Homepage desktop](docs/screenshots/home-desktop.png) | ![Lobby desktop](docs/screenshots/lobby-desktop.png) |

| Active Gameplay (Desktop) | Active Gameplay (Mobile) |
| --- | --- |
| ![Active gameplay desktop](docs/screenshots/gameplay-desktop.png) | ![Active gameplay mobile](docs/screenshots/gameplay-mobile.png) |

| Round Completed (Desktop) | Tied Winner Screen (Desktop) |
| --- | --- |
| ![Round completed desktop](docs/screenshots/round-completed-desktop.png) | ![Tied winner desktop](docs/screenshots/tied-winner-desktop.png) |

---

## How to Play

1. **Enter a nickname & customize your avatar** — Choose a name (2–20 characters: letters, numbers, spaces, hyphens, underscores) and customize your avatar color, eyes, and mouth (or roll Random).
2. **Create a room or join with a code** — Configure your game settings and create a room, or enter a friend's 6-character room code to join.
3. **Wait in the lobby** — Share the room code using the Copy Code button and inspect the room settings summary.
4. **Ready up** — Players toggle their ready status while waiting for everyone to join.
5. **Host starts the game** — Once at least 2 players are in the room, the host clicks **Start Game**.
6. **Drawer chooses a word** — The selected drawer has 15 seconds to pick from 1–5 options; if time expires, the server automatically selects one and reveals it privately to the drawer.
7. **Draw while others guess** — The drawer sketches on the shared canvas using brush colors, sizes, eraser, Undo, or Clear while guessers submit answers in the guess box (separate from general chat).
8. **Earn points** — Correct guesses award points immediately to both the guesser and the drawer. Turns end when everyone guesses correctly, the draw timer expires, or the drawer remains disconnected past the 10-second grace period.
9. **Rotate turns** — Every player draws once per round before advancing to the next round.
10. **Final leaderboard & winner** — After all configured rounds finish, the Game Completed screen highlights the winner (or tied first-place winners) and keeps the chat history accessible.

### Spectator Mode

Check **Join as Spectator** on the homepage and enter a valid 6-character room code to watch an existing room without consuming a player slot. Spectators receive public game updates, live drawing strokes, and chat/guess feeds (their own chat messages are tagged `Spectator`), and the server strictly blocks them from starting games, selecting words, drawing, undoing, clearing, or submitting guesses.

---

## Room Settings

All settings are validated server-side against `server/src/utils/validation.ts` and `server/src/models/room.model.ts`:

| Setting | Allowed Range / Values | Default |
| --- | --- | --- |
| Maximum Players | `2–20` | `8` |
| Rounds | `1–10` | `3` |
| Draw Time | `15–240` seconds | `80` |
| Word Choices | `1–5` | `3` |
| Progressive Hints | `true` / `false` | `false` |
| Language | `english`, `hindi`, `spanish`, `french`, `german` | `english` |
| Room Visibility | `Public` / `Private` (`isPrivate: boolean`) | `false` (Public) |

> **Note on Room Visibility:** The `isPrivate` flag is stored with the room and shown in the lobby, but **joining currently always requires a 6-character room code**. There is no public room browser or matchmaking queue.

---

## Scoring System

All scores are calculated strictly on the server (`server/src/services/scoring.service.ts`) and persisted in MongoDB:

- **Correct Guesser:** `100 + Math.floor(remainingSeconds)`
  - Example: 60s remaining → `160 pts`; 30s remaining → `130 pts`; 0s remaining → `100 pts`.
- **Current Drawer:** `50` points for each eligible player who guesses correctly during the turn.
  - Example: 2 correct guesses → `100 pts`.
- **Persistence & Ties:** Scores accumulate across all rounds of a match and persist in MongoDB. Rankings sort by descending score (with deterministic tie-breakers). If multiple players finish with the highest score, **all tied top scorers** are declared first-place winners.

---

## Project Structure

```text
DrawAndGuess/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/       # AvatarCustomizer, ChatPanel, DrawingCanvas, GameScoreboard, etc.
│   │   ├── config/env.ts     # Client env validation & URL normalization
│   │   ├── constants/        # Avatar, chat, drawing, and room constants
│   │   ├── pages/            # HomePage, LobbyPage, GamePage
│   │   ├── routes/           # AppRouter (/, /room/:code, /room/:code/game)
│   │   ├── services/         # Axios API client, room service, Socket.IO singleton
│   │   ├── types/            # Shared frontend TypeScript contracts
│   │   ├── utils/            # Error formatting & sessionStorage helpers
│   │   ├── App.tsx
│   │   ├── index.css         # Tailwind CSS v4 & shared theme styles
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json
│   ├── README.md
│   ├── vercel.json           # SPA rewrite rule for client-side routes
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   ├── config/           # env.ts, database.ts, socket.ts
│   │   ├── controllers/      # health.controller.ts, room.controller.ts
│   │   ├── data/             # words.ts (English categories & hints), wordBanks.ts (4 languages)
│   │   ├── models/           # room.model.ts (Mongoose schema)
│   │   ├── routes/           # index.ts, health.routes.ts, room.routes.ts
│   │   ├── services/         # game, room, drawing, chat, guess, scoring, socketRegistry
│   │   ├── sockets/          # index.ts, drawing/chat/guess event handlers
│   │   ├── types/            # Backend event & payload TypeScript types
│   │   ├── utils/            # appError, drawingValidation, logger, roomCode, validation
│   │   ├── app.ts            # Express app & error handling middleware
│   │   └── server.ts         # HTTP server startup & graceful shutdown
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── docs/
│   └── screenshots/          # Genuine QA screenshots embedded above
├── .gitignore
├── ARCHITECTURE.md
└── README.md
```

---

## Local Installation and Setup

### Prerequisites

- **Node.js:** `>=20.19.0` for server; `^20.19.0 || >=22.12.0` for client
- **npm**
- **MongoDB Atlas account** or compatible MongoDB instance
- **Git**

### 1. Clone the repository

```bash
git clone https://github.com/pragatipandey25/Draw-and-Guess.git
cd Draw-and-Guess
```

### 2. Install dependencies

Install frontend and backend dependencies separately:

```bash
cd client
npm install
```

```bash
cd ../server
npm install
```

### 3. Configure environment variables

Copy the example files (never commit real `.env` files):

```bash
# In client/
cp .env.example .env

# In server/
cp .env.example .env
```

Fill in `MONGODB_URI` in `server/.env` (see [Environment Variables](#environment-variables) and [MongoDB Atlas Setup](#mongodb-atlas-setup)).

### 4. Start the application (two terminals)

**Terminal 1 — Backend (`server/`):**

```bash
cd server
npm run dev
```

Available backend scripts (`server/package.json`):

```bash
npm run dev         # Watch mode via tsx (src/server.ts)
npm run type-check  # TypeScript check (tsc --noEmit)
npm run build       # Compile TypeScript to dist/
npm start           # Run compiled server (node dist/server.js)
```

**Terminal 2 — Frontend (`client/`):**

```bash
cd client
npm run dev
```

Available frontend scripts (`client/package.json`):

```bash
npm run dev         # Start Vite dev server (default http://localhost:5173)
npm run lint        # Run ESLint
npm run type-check  # TypeScript project build check (tsc -b)
npm run build       # Type-check and build production bundle to dist/
npm run preview     # Preview built production bundle locally
```

---

## Environment Variables

Trailing slashes are normalized automatically on both client and server. Never place secrets in `VITE_*` variables.

### Frontend (`client/.env.example`)

| Variable | Description | Example / Default |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for the Express REST API | `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Origin URL for Socket.IO connections | `http://localhost:5000` |

### Backend (`server/.env.example`)

| Variable | Description | Example / Default |
| --- | --- | --- |
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Runtime mode (`development` or `production`) | `development` |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma-separated, no trailing slashes | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>?retryWrites=true&w=majority` |

> **Production fail-fast behavior:**
> - **Frontend production builds** throw an error if `VITE_API_URL` or `VITE_SOCKET_URL` is missing (no silent fallback to `localhost`).
> - **Backend production startup** (`NODE_ENV=production`) throws an error and exits if `MONGODB_URI` or `CLIENT_ORIGIN` is missing. In local development, omitting `MONGODB_URI` logs a warning and starts with `"database": "disconnected"` on `/api/health`.

---

## MongoDB Atlas Setup

1. Create a free (or paid) cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with read/write permissions and a strong password.
3. Under **Network Access**, allow your local IP address (and your hosting provider's outbound access, e.g., `0.0.0.0/0` for Render dynamic IPs).
4. Click **Connect → Drivers** on your cluster and copy the `mongodb+srv://...` connection string.
5. Insert your target database name before the query string (e.g., `/drawandguess?retryWrites=true&w=majority`).
6. Set `MONGODB_URI` in `server/.env` (local) and in Render's Environment settings (production).
7. Start the backend and open `GET /api/health` (locally `http://localhost:5000/api/health`). Confirm HTTP `200` with `"database": "connected"`.

---

## Deployment

### Frontend — Vercel

- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** Configured in `client/vercel.json` to rewrite `/(.*)` → `/index.html`, ensuring direct visits and refreshes on `/room/:code` and `/room/:code/game` work properly.
- **Required Environment Variables:**
  - `VITE_API_URL` = `https://draw-and-guess-icxp.onrender.com/api`
  - `VITE_SOCKET_URL` = `https://draw-and-guess-icxp.onrender.com`

### Backend — Render Web Service

- **Root Directory:** `server`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start` (`node dist/server.js`)
- **Host / Port Binding:** Listens on `0.0.0.0` using `process.env.PORT`.
- **Health Check Path:** `/api/health` (returns HTTP `200` when MongoDB is connected, `503` when disconnected).
- **Required Environment Variables:**
  - `NODE_ENV` = `production`
  - `CLIENT_ORIGIN` = `https://draw-and-guess-pi.vercel.app` (comma-separated for multiple origins)
  - `MONGODB_URI` = your Atlas connection string
  - `PORT` = injected automatically by Render

### Free-Tier Limitations

- **Cold Starts:** Render free-tier services sleep after periods of inactivity, introducing a brief wake-up delay on the first API or Socket.IO request.
- **In-Memory Transient State:** While rooms, player profiles, avatars, and scores are persisted in MongoDB, active turn state, timers, drawing history, chat history, guess history, and socket registries live in backend memory. Active games are **not** preserved across backend restarts or redeployments.

---

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, Mermaid diagram, complete REST API and Socket.IO event contracts, security model, drawing/undo pipeline, scoring, progressive hints, and limitations.
- [client/README.md](client/README.md) — Concise frontend setup and reference.
