# Draw & Guess

Full-stack multiplayer drawing and guessing game inspired by skribbl.io.

## Tech Stack

- **Frontend (`client/`)**: React, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Axios, Socket.IO Client
- **Backend (`server/`)**: Node.js, Express, TypeScript, Socket.IO, MongoDB, Mongoose, CORS, dotenv

## Project Structure

```text
DrawAndGuess/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── config/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── sockets/
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js (v18+ recommended; verified with v22.14.0)
- npm
- MongoDB (local instance or MongoDB Atlas connection string)

## Installation

Install dependencies separately for the frontend and backend:

```bash
cd client
npm install
```

```bash
cd server
npm install
```

## Environment Variables

Copy the example files and configure your local values. Never commit `.env` files or hardcode credentials.

**Frontend (`client/.env`)**

```bash
cp client/.env.example client/.env
```

- `VITE_API_URL` — Base URL for the Express REST API (default: `http://localhost:5000/api`)
- `VITE_SOCKET_URL` — Origin URL for Socket.IO (default: `http://localhost:5000`)

**Backend (`server/.env`)**

```bash
cp server/.env.example server/.env
```

- `PORT` — HTTP server port (default: `5000`)
- `NODE_ENV` — Runtime mode (default: `development`)
- `CLIENT_ORIGIN` — Allowed CORS origin(s), comma-separated (default: `http://localhost:5173`)
- `MONGODB_URI` — MongoDB connection string (required for database connectivity)

> If `MONGODB_URI` is not set, the backend starts with a warning and reports `"database": "disconnected"` on `GET /api/health`. If `MONGODB_URI` is set and the connection fails, the server exits with an error.

## Development Commands

### Backend (`server/`)

```bash
npm run dev         # Start development server with watch mode (tsx)
npm run type-check  # Run TypeScript type checking
npm run build       # Compile TypeScript to dist/
npm start           # Run compiled server (dist/server.js)
```

### Frontend (`client/`)

```bash
npm run dev         # Start Vite dev server
npm run lint        # Run ESLint
npm run type-check  # Run TypeScript type checking
npm run build       # Type-check and build production bundle
npm run preview     # Preview production build
```

## Health Check

When the backend is running:

- `GET http://localhost:5000/api/health` returns server status, ISO timestamp, and the current Mongoose connection state (`disconnected`, `connected`, `connecting`, or `disconnecting`).
