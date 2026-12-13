# Test report · 13 December 2026

Windows, Node 24.12.0, npm 11.6.2, Expo 58.1.3 and React Native 0.88.2. Automated database tests used mongodb-memory-server 12 with MongoDB 8.2.11 running as a private one-member replica set. No production MongoDB database was used. No repository metadata was present at the root, backend or frontend. A separate local source snapshot and SQLite backups were made.

## Executed

| Check | Observed result |
|---|---|
| Original backend and frontend npm test | Passed before conversion |
| npm ci in both folders | Passed |
| SQLite integrity and dry run | Passed. Configured source game.sqlite contained 0 profiles, 0 matches and 0 finishes |
| Migration in isolated MongoDB | Source snapshot imported and verified. Populated fixture with one profile, finish and room imported twice and verified. Conflict rejected, original profile retained |
| Backend npm test | Passed on final rerun. 150 Ludo simulations plus 100 simulations for each game and each of 2, 3 and 4 players, totaling 750 CPU matches |
| Local and online match tests | Six full shared-device games and 12 full Friends/World handler games. Final run covered 5,247 online transitions with time controlled for testing |
| Rules | 288 perspective cases, all four diagonal color starts, clockwise turns, ranking, capture, safe tiles, third six, exact home, timed choice and all 600 starting-square/roll combinations in Snakes |
| Identity and scoring | Local RSA-signed JWT fixtures and invalid issuer, audience, provider, verified email, time and expiry. Auto-registration, edits, collisions, deletion of game data, privacy, concurrent completion, global statistics, history, guest and Friends exclusion |
| Rooms and chat | Concurrent joins, capacity, invalid and expired codes, queues by game/count, cancel and requeue after leaving, grace/CPU takeover, recovery with a new room manager reading persisted state, stale writes, replayed actions, chat restrictions, cooldown, report and block |
| HTTP and WebSocket | Real child server and clients, liveness, readiness, malformed token, unauthorized origin, oversized body, notifications, HTTP snapshots, conditional polls, stale roll and socket reconnect for both games. 120 timed requests |
| Negative startup | With an empty MongoDB URI, persistent startup exited 1 with a configuration message |
| Frontend npm test and npx tsc --noEmit | Passed. Built 1,196,588-byte HTML with inline font and sound data. Static rendering tests cover both boards, dice locks, rooms and standings for 2–4 players |
| Chrome offline | Pass & Play Ludo at 320 × 568 and 768 × 1024, Computer Snakes at 412 × 915. Browser context disconnected after bundle load. Dice, board fit, leaving and absence of temporary names in local storage checked |
| Chrome online | Two isolated browser contexts using the real loopback API. Friends invite creation and join, visible chat bubble, blocking, roll and page reload recovery passed |
| Expo and dependencies | Expo Doctor 20/20. expo install --check passed. npm audit reported zero known vulnerabilities for both lockfiles on this run |
| Android prebuild | Passed in an isolated copy installed with npm ci. Verified package, portrait, adjustResize, adaptive icon layers, splash and Google package autolinking. Manifest removes camera, microphone, overlay and legacy external storage permissions |
| Android export | Passed. 660 modules, Hermes bundle reported as 4 MB, one Metro splash asset. The other WebView assets are embedded inside the generated HTML |
| Preservation | All supplied files in frontend/assets compared byte-for-byte equal to the source snapshot |

Tests run from the respective directories are listed in [README](README.md). SQLite emitted Node's experimental API warning in migration tests. Metro reported a non-fatal color environment warning. A first prebuild using linked dependencies stalled, so the verified prebuild used a clean independent installation. A browser timing assertion initially sampled before the cube existed. It now waits for the rendered element and times out on failure.

## Outstanding verification

- Atlas SRV connectivity, cloud indexes, migration into the selected remote target, backup restore and hosting failover require a configured target. The source had no historical player data to validate beyond fixtures.
- Google Play Services, real Firebase login and remote deletion, certificate matching, native refresh after an OS process kill and native secure storage require a configured signed build. Signed JWT tests used local keys. No real Firebase account was deleted.
- adb reported no connected devices and the emulator list was empty. SDK platforms on this machine stopped at 36.1 while the installed React Native catalog requests compile SDK 37. No native Gradle build, APK, AAB, installation, merged release manifest or store release was verified.
- No physical touch, audio, haptics, clipboard, share sheet, real Android WebView, system Back, installed offline cold launch, cellular switching, long soak, thermal, public load or live Render tests. Chrome measurements are described [separately](PERFORMANCE_REPORT.md).
