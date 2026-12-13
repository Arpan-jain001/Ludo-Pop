# Realtime protocol

Connect to `wss://HOST/live` in production. Development also accepts ws on the configured local origin. Use text frames up to 12,000 bytes. The JSON envelope carries a safe integer key, body as a JSON string, and optional authorization using the same Bearer header value as HTTP. Each seat supplies a secret random UUID id. Never log these envelopes.

```json
{"key":1,"body":"{\"op\":\"world\",\"id\":\"639b2176-e8eb-4a90-8a88-74a302eed3dd\",\"kind\":\"snake\",\"n\":3}"}
```

| op | Additional fields and behavior |
|---|---|
| world | kind ludo or snake, n 2–4, optional color and skin. Match humans in exactly that queue |
| create | Same fields for a private room |
| join | room, optional color and skin. Uses host rules and capacity |
| poll | room, optional ifVersion. Refreshes presence. A match returns unchanged true and version when current |
| roll | room and seq. Server rolls only on the caller's turn |
| move | room, seq and i for a legal piece index 0–3 |
| chat | room, msg of 1–140 characters. Minimum 650 ms between sends. World accepts only the exact speech array |
| block or report | room, by and at of another sender's retained message. Both hide the sender in that room. Report also persists a moderation record |
| leave | room. Cancel waiting or relinquish a running seat to CPU |

Add a UUID actionId for mutations. Each seat remembers the last 16 accepted IDs. Sequence mismatches on roll or move return authoritative state without repeating gameplay. The request key correlates the ack `{key,status,data}`. State includes room, me, p, version, seq, phase, turn, die, ranks, now, until and filtered chat. Motion describes the moving piece, step, lead, path, jump and captures. Room version tracks persisted changes and seq tracks gameplay phase changes.

A notification `{changed,version}` signals the subscribed room to fetch a private view. No other player's session identifiers are broadcast. A client can send up to five concurrent requests. The server pings every ten seconds and drops an unresponsive peer on the next check. The client retries opening a socket on subsequent requests with exponential backoff, jitter and HTTP fallback. After reconnect use poll with the same id, room and account.

World waiters disappear on socket close or after 8.5 seconds without a refresh. Friends waiters and active seats get 45 seconds. A timed-out active seat becomes CPU and loses scoring eligibility unless already finished. Turn deadlines are 12 seconds for rolling and 10 for choosing. Match state expires after two hours without persisted changes.
