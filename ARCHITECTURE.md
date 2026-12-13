# Runtime architecture

## Android

App.tsx hosts an offline HTML string built by build.mjs from game/main.jsx, JSX components, SVG, CSS, the bundled Fredoka font and two audio files. The WebView uses the API origin as base URL, or an offline origin. React Native handles clipboard, text sharing, PNG sharing, haptics, lifecycle, back, safe areas and the login bridge. login.ts loads native Google Sign-In only in configured native builds. Refresh tokens stay in SecureStore. A short-lived ID token is held in WebView memory. A guest UUID and current room live in origin-local storage for process recovery. Treat the UUID as a private seat credential.

Local modes run the same rules as the server. Integration tests compare the two rules files byte for byte. The server never accepts local standings. The Ludo board transforms logical coordinates for online seats. Snakes retains the serpentine numbering and rotates player cards only. Motion renders transient positions on animation frames. Each command and clock transition operates on whole game states.

## Node and MongoDB

- server.js handles startup, HTTP limits and shutdown. routes/api.js shares the same controller and authorization checks with sockets/live.js.
- middleware verifies Firebase signatures and claim constraints. controllers/account.js controls profile writes. services/users.js generates a unique nickname on first login, stores trusted fields, and handles removal. Email is displayed from verified claims only.
- services/rooms.js owns one in-process map of active games, six possible World queue keys, a lock per room and a separate admission lock. Timers advance even when no requests arrive. Admission currently scans active rooms for duplicates. Load test this before broad rollout.
- game/seats.js controls joining, grace periods, CPU takeover and private state filtering. game/chat.js enforces chat rules and records reports. lib/rules.js controls dice, choices, motion, turns and placement.
- services/store.js commits a validated room snapshot with an expected version. Sockets receive notifications after persistence. Presence refreshes stay in memory between changes. A restart restores live games and allows players to reconnect. Waiting World seats must queue again. An all-bot unfinished room is abandoned.
- User holds unique UID, public player ID, case-insensitive name key, token and photo fields, timestamps, wins and games per board and globally. Losses and rates are derived. Match contains one record per completed game with eligible entries. MatchHistory is a projection over indexed Match entries. Leaderboard reads indexed User counters. ChatMessage is a bounded Room subdocument. These views avoid duplicating collections.
- World scoring performs room completion, insertion under a unique match key and increments in one replica-set transaction. Only the first insert can score. A user recreation receives a fresh player ID. Friends entries appear only in history. Guest-only games have no permanent Match record.
- Reports keep the selected message and pseudonymous references for 30 days. Revocations retain a hash with a two-hour TTL to reject old sign-ins after account removal. TTL deletion is asynchronous. Authorization checks room expiry independently of cleanup.

## Operational boundaries

Run exactly one active server. A version condition prevents lost writes but cannot distribute clocks and queue membership. Before scaling, replace local queue admission, locks, presence and notifications with coordinated leases, atomic queue operations and pub/sub such as Redis. Use fencing for timers, shared throttling and durable MongoDB commits. Test failover before adding a second writer.

Firebase and MongoDB do not share a transaction. If Firebase deletion succeeds and database cleanup fails, an operator must reconcile remaining game data. Provide a verified support removal process before launch. Deletion does not immediately erase a temporary room snapshot or a moderation report.
