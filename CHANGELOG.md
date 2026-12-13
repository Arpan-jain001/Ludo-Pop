# Changes · 13 December 2026

## Persistence and service

- Converted SQLite-backed API handlers to Mongoose and split startup, controllers, validation, authorization, sockets, game seats, chat, services and utilities. Updated the container for Node 24. Kept the original SQL definitions for migration checks and retained local SQLite files.
- Added Atlas configuration, replica-set checks, pool settings, startup indexes, schema checks, optimistic room updates, health and readiness, shutdown and a temporary local service. Added read-only backups and transactional migration with conflict and repeat verification.
- Added automatically generated signed-in profiles with unique player IDs, editable case-insensitive nicknames, photo URL, activity and preference storage. Verified email stays out of MongoDB. Added account deletion, short-lived revocations, global and per-game counters, percentages and recent history.
- Added unique result keys and transactional scoring. Excluded local, guest and forfeited seats from World credit. Friends placements do not change rankings.
- Added exact origin and transport checks, IP throttling, JSON and WebSocket limits, reduced errors, server clocks, grace periods, conditional polling, socket heartbeat and connection recovery. Separated configuration and updated ignore rules.

## Gameplay and interface

- Preserved boards, existing rules, assets, modes, seating, animations, native integration and offline build. Updated dice timing to 300 ms and let short automatic moves remain visible for at least that duration. Retained 76 ms steps and 85 ms automatic lead.
- Added room invitation sharing, global standings, percentages, recent results, account controls and a scrollable in-game chat section. Added incoming sound, moderation controls, 30-message retention and 30-day moderation records.
- Reused audio buffers and memoized animated seats and Snakes rendering. Reduced background and active polling, improved reconciliation, and kept transient pass-and-play names out of storage.
- Added an SDK-matched development client and EAS development profile. Retained preview and production. Removed overlay permission, upgraded esbuild and constrained the Expo fingerprint minimatch dependency to a patched version. Added Chrome tests.

## Defects addressed

- The old backend depended on client traffic for timers and left disconnected players without a durable takeover path. Rooms now have server deadlines, reconnect handling and snapshots.
- Repeated World entries, departures and stale queue occupants could interfere with matching. Queue admission is serialized, disconnected World waiters are removed and CPU seats no longer prevent a new search.
- The old WebView stored its seat only for a single session. It now restores from persistent origin storage. Android Back previously preferred Leave over the open panel.
- Concurrent chat could supersede a move response. Independent request tracking and room versions protect gameplay. Server updates during pending work trigger a refresh.
- Original profile creation required manual registration and its nickname could never be edited. Google sign-in now assigns a profile and exposes a rename form. Deletion previously only removed the profile and results.
- A slow frame could cause the browser timing test to read the dice before React mounted the cube. It now waits for an actual cube or fails with a timeout.

See [test evidence](TEST_REPORT.md), [performance](PERFORMANCE_REPORT.md) and [release limitations](DEPLOYMENT.md).
