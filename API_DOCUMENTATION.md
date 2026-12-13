# HTTP API

Use the backend origin with HTTPS in production. Send JSON objects as application/json. Provide `Authorization: Bearer <Firebase ID token>` for signed-in users. Omit it for guests. No body fields can authorize an account or submit scores.

| Method and route | Response |
|---|---|
| GET /health | Process liveness, ok true |
| GET /ready | MongoDB ping and connection state, 503 if unavailable |
| GET /privacy | HTML privacy notice |
| GET /api/account | Guest status, or auto-registered private profile with playerId, verified email, name, skin, color, stats and last 20 online results |
| GET /api/account?game=global | Top 30 rows with rank, name, games, wins, losses and winRate. Also accepts ludo and snake |
| GET /api/account?config | Existing public Firebase Web configuration if complete |
| POST /api/account | Authenticated update with name and/or color and skin. Name uses 3–14 ASCII letters, digits, spaces, underscore or hyphen, starting with a letter. Token values are 0–3 |
| POST /api/account with deleteAccount true | Requires a recent Google sign-in within five minutes. Calls Firebase deletion then removes the game account and match entries. Legacy deleteProfile true removes only game data |
| POST /api/play | Authorized, per-seat play response with the same operations as [live sockets](SOCKET_EVENTS.md) |

## Local guest example

```powershell
$api = 'http://localhost:8080'
$id = [guid]::NewGuid().ToString()
$action = @{op='create'; n=2; kind='ludo'; id=$id; color=0; skin=1} | ConvertTo-Json
$game = Invoke-RestMethod "$api/api/play" -Method Post -ContentType application/json -Body $action
$game.room
$leave = @{op='leave'; id=$id; room=$game.room} | ConvertTo-Json
Invoke-RestMethod "$api/api/play" -Method Post -ContentType application/json -Body $leave
```

Errors use a JSON error string. Handle 400 invalid input, 401 reauthentication, 403 authorization or origin, 404 unknown endpoint, 409 conflict, 410 expired seat, 413 size, 415 content type, 429 throttling, and 503 temporary service failure. The server limits bodies to 4096 bytes and requests to 240 per IP per ten seconds. Use a trusted reverse proxy for forwarded host information.
