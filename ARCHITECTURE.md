# Architecture — Draw & Guess

This document describes the technical architecture, API and Socket.IO contracts, security boundaries, and runtime behavior of **Draw & Guess**, based directly on the implemented source code.

---

## 1. System Overview

Draw & Guess uses a separated client-server architecture:

- **Frontend (`client/`):** React 19 + TypeScript + Vite SPA styled with Tailwind CSS v4. Handles routing, lobby/gameplay UI, HTML5 Canvas pointer capture/rendering, Axios REST calls, and Socket.IO client subscriptions.
- **Backend (`server/`):** Express 5 REST API + Socket.IO 4.8 server sharing a single Node.js HTTP server (`0.0.0.0:$PORT`). Owns all authoritative game rules, timers, drawing/chat/guess validation, rate limiting, secret-word storage, and score computation.
- **Database (MongoDB Atlas via Mongoose 9):** Persists rooms, player membership, avatars, ready states, room settings, room status, and final/running player scores.

```mermaid
flowchart LR
    Client["React + TypeScript + Vite\n(Vercel SPA)"]
    API["Express 5 REST API\n(/api/health, /api/rooms/*)"]
    WS["Socket.IO 4.8 Server\n(WebSocket + polling fallback)"]
    Mem["In-Memory State\n(game engine, timers, canvases,\nchat, guesses, socket registry)"]
    DB["MongoDB Atlas\n(Mongoose 9 — Room collection)"]

    Client -- "HTTPS REST (Axios)" --> API
    Client <-- "WSS / Socket.IO" --> WS
    API --> DB
    API --> Mem
    WS --> Mem
    WS --> DB
```

---

## 2. Frontend Architecture

- **Routing (`client/src/routes/AppRouter.tsx`):**
  - `/` → `HomePage` (player setup, avatar customization, language selector, room creation/join, spectator toggle, live server status)
  - `/room/:code` → `LobbyPage` (room code copy, settings summary, player cards, ready toggle, host-only Start Game)
  - `/room/:code/game` → `GamePage` (header/timer bar, `GameScoreboard`, `WordChoicePanel`, `DrawingCanvas`, round-end summary, completed-game winner/tie view, `ChatPanel`)
  - `*` → Redirects to `/`
- **Configuration (`client/src/config/env.ts`):** Normalizes trailing slashes. In production builds (`import.meta.env.PROD`), throws immediately if `VITE_API_URL` or `VITE_SOCKET_URL` is absent. In development, defaults to `http://localhost:5000/api` and `http://localhost:5000`.
- **Services:**
  - `api.ts` & `room.service.ts` — Axios wrappers for REST endpoints.
  - `socket.ts` — Lazy singleton Socket.IO client (`autoConnect: false`, `transports: ['websocket', 'polling']`).
- **Session Storage (`client/src/utils/storage.ts`):** Stores `draw_and_guess_username`, `draw_and_guess_avatar`, and per-room `draw_and_guess_room_<CODE>` (`playerId`, `username`, `avatar`, or spectator flag/ID) inside `window.sessionStorage`.
- **Subscription Stability:** `LobbyPage` and `GamePage` depend on primitive avatar fields (`color`, `eyes`, `mouth`) rather than object references so React re-renders do not trigger unnecessary `room:subscribe`/`room:unsubscribe` churn.
- **UI & Components (`client/src/components/`):** `AvatarCustomizer`, `BrandLogo`, `CartoonAvatarRow`, `ChatPanel`, `ConfettiBurst`, `CreateRoomForm`, `DrawingCanvas`, `GameScoreboard`, `HomeDoodleWallpaper`, `HowToPlayCard`, `JoinRoomForm`, `PlayerAvatar`, `PlayerList`, `RoomSettingsSummary`, `WordChoicePanel`, `Alert`.

---

## 3. Backend Architecture

- **Bootstrap (`server/src/server.ts`):** Creates `http.Server(app)`, initializes Socket.IO via `initSocket(httpServer)`, connects to MongoDB, binds to `0.0.0.0` on `env.port`, and registers `SIGINT`/`SIGTERM` handlers that clean up all active games/timers, clear the socket registry, close Socket.IO/HTTP, and disconnect Mongoose.
- **Express App (`server/src/app.ts`):** Configures CORS with `env.clientOrigins`, JSON parsing, `/api` router, 404 handler, and centralized error middleware mapping `AppError`, Mongoose `ValidationError` (`400`), malformed JSON (`400`), duplicate key `11000` (`409`), and unexpected errors (`500`).
- **Layered Modules:**
  - `routes/` → `health.routes.ts`, `room.routes.ts`, `index.ts`
  - `controllers/` → `health.controller.ts`, `room.controller.ts`
  - `services/` → `room.service.ts`, `game.service.ts`, `drawing.service.ts`, `chat.service.ts`, `guess.service.ts`, `scoring.service.ts`, `socketRegistry.service.ts`
  - `sockets/` → `index.ts`, `drawing.handlers.ts`, `chat.handlers.ts`, `guess.handlers.ts`
  - `data/` → `words.ts`, `wordBanks.ts`
  - `utils/` → `appError.ts`, `drawingValidation.ts`, `logger.ts`, `roomCode.ts`, `validation.ts`

---

## 4. Database Architecture

Only **one Mongoose collection (`rooms`)** is used (`server/src/models/room.model.ts`).

### MongoDB-Persisted Data (`Room` schema, `timestamps: true`)

| Field | Type / Rules |
| --- | --- |
| `code` | Unique uppercase 6-char alphanumeric string (`ROOM_CODE_REGEX`) |
| `hostPlayerId` | String (UUID of room creator) |
| `status` | `'waiting' \| 'started' \| 'finished'` (default `'waiting'`) |
| `players[]` | `playerId`, `username` (2–20 chars), optional `avatar` (`color: 0–14`, `eyes: 0–7`, `mouth: 0–7`), `isReady`, `score` (int ≥ 0), `joinedAt` |
| `settings` | `isPrivate`, `maxPlayers` (2–20, default 8), `rounds` (1–10, default 3), `drawTime` (15–240, default 80), `wordCount` (1–5, default 3), `progressiveHints` (default `false`), `language` (enum of 5, default `'english'`) |

### Transient In-Memory Data (Server Process Memory)

- Active game state (`InternalGameState`: phase, turn order, turn index, `usedWords`, `wordOptions`, `selectedWord`, hint schedule/indices, `correctGuessers`, active countdown & transition timers).
- Socket identity registry (`socketId → { roomCode, role, playerId, username, avatar? }`).
- Per-room canvas segment buffer & undo stack (`drawing.service.ts`).
- Per-room chat history (`chat.service.ts`).
- Per-turn guess history (`guess.service.ts`).
- Per-socket sliding-window rate-limit buckets for strokes, clears, undos, chat, and guesses.

Because transient state lives in process memory, it is cleaned up on game end and shutdown, and is **not** preserved across server restarts or shared across multiple backend instances.

---

## 5. REST API Documentation

Base path: `/api` (`server/src/routes/index.ts`, `server/src/routes/room.routes.ts`).

| Method | Endpoint | Purpose | Auth / Rules | Success | Common Errors |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Server & MongoDB readiness check | Public | `200` `{ status: "ok", timestamp, database: "connected" }` | `503` when MongoDB is not connected |
| `POST` | `/api/rooms` | Create a new room & host player | Validates username, optional avatar, settings | `201` `{ room, player }` | `400` validation error (`INVALID_USERNAME`, `INVALID_AVATAR`, etc.) |
| `POST` | `/api/rooms/join` | Join a waiting room by code | Rejects started/full rooms, duplicate usernames (case-insensitive) & duplicate `playerId` | `200` `{ room, player }` | `400` invalid input, `404` `ROOM_NOT_FOUND`, `409` `ROOM_ALREADY_STARTED` / `ROOM_FULL` / `DUPLICATE_PLAYER` / `DUPLICATE_USERNAME` |
| `GET` | `/api/rooms/:code` | Fetch serialized room details | Awaits pending score persistence | `200` `{ room }` | `400` `INVALID_ROOM_CODE`, `404` `ROOM_NOT_FOUND` |
| `GET` | `/api/rooms/:code/game` | Fetch public game state (never includes secret word) | Verifies room exists | `200` `{ game }` | `400` `INVALID_ROOM_CODE`, `404` `ROOM_NOT_FOUND` |
| `POST` | `/api/rooms/:code/start` | Start the game & initialize engine | Host-only (`hostPlayerId === playerId`), `status === 'waiting'`, ≥ 2 players | `200` `{ room }` | `400` `NOT_ENOUGH_PLAYERS`, `403` `HOST_ONLY_ACTION`, `404` `ROOM_NOT_FOUND`, `409` `ROOM_ALREADY_STARTED` |
| `PATCH` | `/api/rooms/:code/ready` | Update player ready status | Valid room player, `status === 'waiting'`, boolean `isReady` | `200` `{ room }` | `400` `INVALID_READY_STATE`, `404` `ROOM_NOT_FOUND` / `PLAYER_NOT_FOUND`, `409` `ROOM_ALREADY_STARTED` |

Error responses use `{ message, code? }`.

---

## 6. Socket.IO Event Documentation

All action handlers derive the caller's `roomCode`, `role`, `playerId`, and `username` strictly from `socketRegistry.service.ts` — client-provided identity fields or correctness flags are never trusted. Most events also support an optional acknowledgement callback `ack({ ok, data?, message?, code? })`.

### Client → Server Events

| Event | Key Payload Fields | Authorization / Validation |
| --- | --- | --- |
| `room:subscribe` | `{ code/roomCode, playerId?, spectator?, username?, avatar? }` | With `playerId`: verifies MongoDB membership, binds as `'player'`, syncs state/chat. With `spectator: true`: verifies room exists, validates username/avatar, binds as `'spectator'` (`spec-<uuid>`), never sends private word. Otherwise joins read-only `lobby:<code>`. |
| `room:unsubscribe` | `roomCode` (string) | Leaves room & lobby channel, unregisters socket identity, triggers player disconnect or spectator count refresh. |
| `game:sync` | `{ roomCode/code }` or string | Registered player or spectator; rejects mismatched room codes. |
| `game:start` | `{ roomCode/code }` (optional) | Registered player only (spectators rejected `403 SPECTATOR_NOT_ALLOWED`), host-only, same rules as REST start. |
| `word:select` | `{ roomCode/code, word }` | Registered player only (spectators rejected), current drawer only, `choosing_word` phase, word must match offered options. |
| `draw:stroke` | `{ roomCode/code, stroke }` (or inline stroke fields) | Registered player, current drawer, `drawing` phase, validated geometry/color/size, rate-limited (`120 / 1s`). |
| `draw:clear` | `{ roomCode/code }` | Registered player, current drawer, `drawing` phase, rate-limited (`5 / 2s`). |
| `draw:undo` | `{ roomCode/code }` | Registered player, current drawer, `drawing` phase, rate-limited (`15 / 2s`). |
| `draw:sync` | `{ roomCode/code }` or string | Registered player or spectator in the same room. |
| `chat:send` | `{ roomCode/code, message }` | Registered player or spectator in the same room, max `200` chars, control chars stripped, rate-limited (`5 / 3s`). |
| `chat:sync` | `{ roomCode/code }` or string | Registered player or spectator in the same room. |
| `guess:submit` | `{ roomCode/code, guess }` | Registered player only (spectators & drawer rejected), `drawing` phase, max `80` chars, rate-limited (`6 / 3s`). |
| `guess:sync` | `{ roomCode/code }` or string | Registered player or spectator in the same room. |
| `disconnect` | *(Socket.IO built-in)* | Clears all per-socket rate-limit buckets, unregisters socket, triggers disconnect handler or room state update. |

### Server → Client Events

| Event | Scope | Key Payload Fields | Purpose |
| --- | --- | --- | --- |
| `room:updated` | Room + `lobby:<code>` | Serialized `room` | Syncs lobby joins, ready toggles, and status changes. |
| `game:started` | Room | `PublicGameState` | Notifies players that the game began so clients navigate to `/game`. |
| `game:state` | Room or single socket | `PublicGameState` | Authoritative public snapshot (never contains secret word). |
| `turn:started` | Room | `roomCode, round, totalRounds, turnNumber, totalTurnsInRound, drawerId, drawerUsername, phase: 'choosing_word', timeRemaining, totalTime, players` | Begins a turn and clears client canvas. |
| `word:options` | **Private (drawer socket(s) only)** | `roomCode, round, options[], timeRemaining, totalTime` | Delivers candidate secret words exclusively to the drawer. |
| `word:selected` | **Split: private + room** | `roomCode, round, drawerId, drawerUsername, wordLength, wordHint, timeRemaining, totalTime` (+ `word` **only** in private drawer emit) | Starts drawing phase; actual `word` is sent only to verified drawer sockets on both manual and automatic selection. |
| `timer:update` | Room | `roomCode, phase, timeRemaining, totalTime` | Authoritative 1-second countdown tick. |
| `hint:updated` | Room | `roomCode, round, wordLength, wordHint, hintsRevealed` | Broadcasts newly revealed grapheme(s) when `progressiveHints` is enabled. |
| `round:ended` | Room | `roomCode, round, totalRounds, drawerId, drawerUsername, word, reason, isGameOver, nextTransitionSeconds, players, correctGuessers[], turnPointsAwarded[]` | Reveals the word and turn scoring summary. |
| `game:ended` | Room | `roomCode, totalRounds, players, winners[], finishedAt` | Emitted once when all configured rounds finish. |
| `score:updated` | Room | `roomCode, round, guesserId, guesserUsername, guesserPointsAwarded, drawerId, drawerUsername, drawerPointsAwarded, remainingSeconds, players` | Immediate leaderboard update after each correct guess. |
| `draw:stroke` | Room excluding sender | `{ roomCode, stroke }` | Streams validated stroke segments to guessers/spectators. |
| `draw:cleared` | Room | `{ roomCode }` | Clears everyone's canvas (drawer clear or new turn). |
| `draw:state` | Room (after undo) or single socket (sync) | `{ roomCode, strokes[], canUndo? }` | Restores full canvas state (`canUndo` forced `false` for spectators on sync). |
| `chat:message` | Room | `{ id, roomCode, playerId, username, message, timestamp, isSpectator? }` | Broadcasts sanitized chat message. |
| `chat:history` | Single socket | `{ roomCode, messages[] }` | Restores in-memory chat history (up to 100 messages). |
| `guess:message` | Room | `{ id, roomCode, playerId, username, guess, timestamp }` | Broadcasts incorrect guess to the shared feed. |
| `guess:correct` | Room | `{ id, roomCode, playerId, username, timestamp, correctCount, totalEligible, guesserPointsAwarded, drawerPointsAwarded }` | Announces correct guess **without** revealing the word. |
| `guess:history` | Room or single socket | `{ roomCode, round, turnNumber, entries[], correctPlayerIds[], correctCount, totalEligible }` | Syncs current turn's guess feed and progress count. |
| `game:error` / `draw:error` / `chat:error` / `guess:error` | Single socket | `{ message, code? }` | Domain-specific validation/authorization errors. |

---

## 7. Room Lifecycle

1. **Create:** `POST /api/rooms` validates inputs, generates a unique uppercase 6-char code (up to 10 collision retries), inserts the `Room` document in MongoDB with the creator as `hostPlayerId`, and returns `{ room, player }`.
2. **Join:** `POST /api/rooms/join` runs an atomic `RoomModel.findOneAndUpdate` checking `status: 'waiting'`, player count `< maxPlayers`, case-insensitive unique username, and unique `playerId`. On success, broadcasts `room:updated` to room and `lobby:<code>`.
3. **Ready:** `PATCH /api/rooms/:code/ready` atomically toggles `players.$.isReady` while `status === 'waiting'` and broadcasts `room:updated`.
4. **Start:** Host-only `POST /api/rooms/:code/start` or Socket.IO `game:start` atomically sets `status: 'started'` (requires ≥ 2 players), broadcasts `room:updated`, and calls `initializeGameForRoom`.
5. **Subscriptions:** Connected clients bind via `room:subscribe`. Unjoined visitors on a lobby URL only join `lobby:<code>` to see player count/status updates.
6. **Spectators:** Visitors joining with `spectator: true` join both `<code>` and `lobby:<code>` with a server-issued `spec-<uuid>` ID and never modify the MongoDB `players` array.

---

## 8. Game State and Turn Management

- **Phases:** `choosing_word` → `drawing` → `round_ended` → next turn (or `game_ended`).
- **Constants (`GAME_TIMINGS` in `server/src/services/game.service.ts`):**
  - `wordChoiceSeconds`: `15`
  - `roundTransitionSeconds`: `4`
  - `drawerDisconnectGraceSeconds`: `10`
- **Turn Rotation:** Each round builds a randomized turn order containing every player once before repeating anyone.
- **Word Selection & Auto-Selection:** On `turn:started`, only the drawer receives `word:options`. If the 15s countdown expires before the drawer picks, the server automatically chooses a word and executes the same private/public `word:selected` split emission so the drawer sees their word immediately while everyone else sees only the masked hint.
- **Turn End Reasons:** `'all_guessed'`, `'timeout'`, or `'drawer_disconnected'`. Guards ensure a turn can end exactly once even if simultaneous guesses arrive alongside a timeout.
- **Game Termination:** After the final turn of `totalRounds`, `status` transitions to `'finished'` in MongoDB, timers/transient buffers are cleaned up, `game:ended` is emitted **once**, and stale timer callbacks are invalidated so a finished game can never restart or accept new strokes/guesses.

---

## 9. Drawing Pipeline

1. **Capture (`DrawingCanvas.tsx`):** Logical canvas resolution is `800×600` (`aspect-[4/3]`) on a pure `#FFFFFF` background. Pointer down creates a unique `strokeId` (UUID); pointer move/up emits normalized segment coordinates `{ from: { x, y }, to: { x, y }, color, size, tool, strokeId }` throttled to `MIN_EMIT_INTERVAL_MS = 10ms`.
2. **Validation (`drawingValidation.ts`):**
   - `tool`: `'pencil' | 'eraser'` (eraser forces `#FFFFFF`).
   - `color`: strict 6-digit hex (`^#[0-9a-fA-F]{6}$`).
   - `size`: finite number `1–40`.
   - Coordinates: finite, accepted within `[-0.05, 1.05]` and clamped to `[0, 1]` rounded to 4 decimals.
   - `strokeId`: optional alphanumeric/hyphen/underscore, max `64` chars.
3. **Storage & Broadcast (`drawing.service.ts`):** Buffer holds up to `5000` segments per room. Validated segments are broadcast via `socket.to(roomCode).emit('draw:stroke', ...)` (excluding the sender, who rendered locally).
4. **Undo & Reversible Clear:**
   - Segments sharing a `strokeId` are grouped as one undo entry, so `draw:undo` removes an entire continuous stroke.
   - When the 5,000-segment cap evicts old segments, `pruneEvictedStrokeAction()` removes orphaned undo entries above the latest clear snapshot.
   - Manual `draw:clear` pushes a snapshot of the current buffer onto the undo stack (capped at `MAX_UNDO_CLEAR_SNAPSHOTS = 10`; pruning removes the oldest snapshot and any obsolete stroke entries beneath it).
   - `canUndoCanvas()` reports whether a valid undo action genuinely exists.
   - Turn transitions call `clearCanvas(roomCode, false)` to wipe both entries and undo stack so previous turns can never be undone/restored.
5. **Rate Limits:** Strokes `120 / 1s`, clears `5 / 2s`, undos `15 / 2s`.
6. **Recovery:** Reconnecting or late-joining clients emit `draw:sync` and replay `strokes[]` from `draw:state`.

---

## 10. Word Privacy and Guess Validation

- `selectedWord` and `wordOptions` live exclusively inside server-side `InternalGameState` — they are never returned by REST routes, `PublicGameState`, `game:state`, `draw:*`, `chat:*`, or `guess:*` payloads before `round:ended`.
- `word:options` is emitted only via `io.to(socketId)` for verified socket IDs belonging to the current drawer.
- `word:selected` sends two distinct payloads: `privatePayload` (includes `word`) exclusively to drawer socket(s), and `publicPayload` (masked `wordHint` + `wordLength` only) to all other sockets in the room.
- `guess:correct` never echoes the guessed text.
- **Unicode & Hindi Normalization (`guess.service.ts`):**
  - Applies `NFKC` normalization and lowercasing.
  - **Hindi:** Preserves Devanagari combining vowel signs (matras), halants, and nuktas while removing punctuation/apostrophes and collapsing whitespace.
  - **Latin scripts (English, Spanish, French, German):** Converts `ß → ss` for German, strips combining diacritics via `NFD` decomposition for accent-friendly matching (e.g., `cafe` matches `café`), strips apostrophes/punctuation, and collapses whitespace.

---

## 11. Chat and Scoring

- **Chat (`chat.service.ts`):** Max `200` chars, control chars removed, newlines/tabs collapsed, max `100` messages retained per room (in memory, deleted on game end), rate limit `5` messages per `3000ms`. Always uses the verified registry username and attaches `isSpectator: true` for spectators.
- **Guesses (`guess.service.ts`):** Max `80` chars, max `100` history entries per turn, rate limit `6` guesses per `3000ms`. Drawer and players who already guessed correctly cannot submit further guesses that turn.
- **Scoring (`scoring.service.ts`):**
  - Guesser: `100 + Math.max(0, Math.floor(remainingSeconds))`
  - Drawer: `50` per unique eligible correct guesser
  - Scores are awarded at most once per guesser per turn, persisted atomically to MongoDB, and broadcast immediately via `score:updated`.
- **Leaderboard & Winners:** `sortLeaderboard()` orders by descending `score`, then `username.localeCompare`, then `playerId.localeCompare`. `computeWinners()` returns **all** players tied at the top score.

---

## 12. Progressive Hints and Languages

- **Setting:** `progressiveHints: boolean` (default `false`). When disabled, `wordHint` stays fully masked (preserving spaces and hyphens) for the entire turn.
- **Grapheme Safety (`server/src/data/words.ts`):** Uses `Intl.Segmenter(locale, { granularity: 'grapheme' })` so multi-codepoint glyphs (especially Devanagari syllables in Hindi) are masked and revealed as complete visual characters instead of broken code units.
- **Hint Cap (`buildHintSchedule`):** For words with `> 2` revealable graphemes and `drawTime >= 10s`, schedules up to `min(floor((letterCount - 1) / 2), floor(drawTime / 5) - 1, 5)` evenly spaced reveals, ensuring the full word is never exposed through hints.
- **Word Banks (`words.ts` & `wordBanks.ts`):**
  - `english`: `120` words across 6 categories (`Animals`, `Food & Drink`, `Objects`, `Nature`, `Sports & Hobbies`, `Vehicles & Places` — 20 words each)
  - `hindi`: `90` words
  - `spanish`: `90` words
  - `french`: `90` words
  - `german`: `90` words
- Used words are tracked in `usedWords` per game to avoid repetition until the bank is exhausted.

---

## 13. Avatar Customization

- Schema (`avatarSchema` in `room.model.ts`): integer fields `color` (`0–14`, 15 colors), `eyes` (`0–7`, 8 styles), `mouth` (`0–7`, 8 styles).
- Validated both client-side (`clampAvatarConfig`) and server-side (`validateAvatar`).
- Persisted inside `Room.players[].avatar` in MongoDB for players and stored in the in-memory socket registry for spectators.
- Rendered consistently across `HomePage`, `LobbyPage`, `GameScoreboard`, and completed-game standings via `PlayerAvatar.tsx`.

---

## 14. Spectator Mode and Security

- **Spectator Identity:** Server assigns `spec-<uuid>` and `role: 'spectator'` in `socketRegistry.service.ts`. Spectators never enter `Room.players` and do not affect `maxPlayers`, turn order, or `totalEligibleGuessers`.
- **Read-Only Enforcement:** Server rejects spectators with `403 SPECTATOR_NOT_ALLOWED` on `game:start`, `word:select`, `draw:stroke`, `draw:clear`, `draw:undo`, and `guess:submit`. `draw:sync` always returns `canUndo: false` for spectators.
- **Room Isolation & Auth:**
  - Every mutating socket event verifies `getSocketIdentity(socket.id)` exists and rejects mismatched `roomCode` payloads with `403 ROOM_MISMATCH`.
  - Unauthenticated sockets cannot draw, clear, undo, chat, guess, select words, or start games (`401 UNAUTHENTICATED_SOCKET`).
  - `room:subscribe` checks MongoDB before trusting any `playerId`.
  - All per-socket rate limits clean up on disconnect.

---

## 15. Reconnection and Failure Handling

- **Identity Restoration:** Clients read `draw_and_guess_room_<CODE>` from `sessionStorage` and re-emit `room:subscribe` on Socket.IO connect/reconnect.
- **Full Sync:** On verified re-subscription, the server immediately sends `game:state`, `chat:history`, `guess:history`, `draw:state`, and (if the caller is the active drawer) re-emits private `word:options` or `word:selected` containing `word`.
- **Drawer Disconnect Grace Period:** If the current drawer loses all connected sockets during a turn, a `10`-second grace timer starts. Reconnecting within 10 seconds cancels the timer; otherwise the turn ends cleanly with reason `'drawer_disconnected'` and gameplay continues.
- **Graceful Shutdown:** `SIGINT`/`SIGTERM` stop all game timers, clear registries, close sockets/HTTP, and disconnect Mongoose cleanly.

---

## 16. Deployment Architecture

- **Frontend (Vercel):** Built from `client/` (`npm run build` → `dist/`). `client/vercel.json` rewrites `/(.*)` → `/index.html` for SPA deep links (`/room/:code`, `/room/:code/game`). Production env vars: `VITE_API_URL`, `VITE_SOCKET_URL`.
- **Backend (Render):** Built from `server/` (`npm install && npm run build` → `npm start`), binding `0.0.0.0` on Render's injected `PORT`. Health check at `/api/health` (`200` connected, `503` disconnected). Production env vars: `NODE_ENV=production`, `CLIENT_ORIGIN`, `MONGODB_URI`.
- **CORS & WebSocket:** Normalized comma-separated `CLIENT_ORIGIN` is shared by Express and Socket.IO (`methods: ['GET', 'POST']`). Client prefers WebSocket (`WSS`) with automatic polling fallback.
- **Free-Tier Constraints:** Render free tier sleeps after inactivity (causing cold-start latency) and restarts wipe in-memory game/drawing/chat state.

---

## 17. Limitations and Future Improvements

- **No public room browser or matchmaking:** Although rooms store an `isPrivate` flag, joining currently requires a 6-character code.
- **No replay / play-again flow:** Completed games offer **Back to Home**; starting a rematch requires creating a new room.
- **In-memory transient game state:** Active matches, timers, canvases, and chat/guess logs are not persisted in a distributed store (e.g., Redis), so they do not survive server restarts and cannot scale across multiple backend instances horizontally.
- **Render free-tier cold starts:** First connection after idle time experiences a wake-up delay.
- **Additional drawing/social polish:** Features such as flood-fill bucket, PNG canvas export, sound effects, and host kick/ban controls are not implemented.
- **Repository test suite organization:** Automated integration/QA scripts were run outside the repository during development and are not currently packaged inside `npm test` scripts.
