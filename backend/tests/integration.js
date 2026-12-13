import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { WebSocket } from 'ws'
import { readFileSync, existsSync } from 'node:fs'
if (existsSync('../frontend/game/lib/rules.js'))
  assert.equal(readFileSync('lib/rules.js', 'utf8'), readFileSync('../frontend/game/lib/rules.js', 'utf8'))
const server = spawn(process.execPath, ['server.js'], {
  env: {
    ...process.env,
    MONGODB_URI: globalThis.testURI,
    FIREBASE_PROJECT_ID: 'local',
    NODE_ENV: 'test',
    LOG_LEVEL: 'info',
    ALLOWED_ORIGINS: '',
    PORT: '0',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const clients = []
const watchdog = setTimeout(() => {
  server.kill()
  process.exit(1)
}, 45000)
try {
  const output = createInterface({ input: server.stdout })
  let port
  let connected = false
  for await (const line of output) {
    if (line === 'MongoDB connected') connected = true
    const started = /^Ludo Pop server started on port (\d+)$/.exec(line)
    if (started) {
      assert(connected, 'Expected MongoDB confirmation before server startup')
      port = Number(started[1])
      break
    }
  }
  assert(port > 0, 'Server did not announce a listening port')
  const host = '127.0.0.1:' + port
  const http = async (path, body) =>
    fetch('http://' + host + path, {
      headers: { 'oai-authenticated-user-id': 'invalid', 'content-type': 'application/json' },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    }).then((r) => r.json())
  assert.equal((await http('/health')).ok, true)
  assert.equal((await http('/ready')).ok, true)
  let accountLogs = ''
  server.stdout.on('data', (chunk) => { accountLogs += chunk })
  assert.equal(
    (await fetch('http://' + host + '/api/account', { headers: { authorization: 'Bearer bogus' } })).status,
    401,
  )
  assert.equal(
    (await fetch('http://' + host + '/health', { headers: { origin: 'https://other.invalid' } })).status,
    403,
  )
  assert.equal(
    (
      await fetch('http://' + host + '/api/play', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: ' '.repeat(4200),
      })
    ).status,
    413,
  )
  assert.equal((await http('/api/account')).signedIn, false)
  assert.deepEqual((await http('/api/account?game=ludo')).rows, [])
  let k = 0,
    ms = []
  async function connect(id = crypto.randomUUID()) {
    const ws = new WebSocket('ws://' + host + '/live')
    clients.push(ws)
    await once(ws, 'open')

    const notices = []
    ws.on('message', (raw) => {
      const m = JSON.parse(raw)
      if (m.changed) notices.push(m.changed)
    })
    async function call(op, options = {}) {
      const key = ++k,
        now = performance.now()
      const packet = await new Promise((resolve) => {
        function receive(raw) {
          const m = JSON.parse(raw)
          if (m.key === key) {
            ws.off('message', receive)
            resolve(m)
          }
        }
        ws.on('message', receive)
        ws.send(JSON.stringify({ key, body: JSON.stringify({ id, op, ...options }) }))
      })
      ms.push(performance.now() - now)
      return packet.data
    }
    return { id, call, notices, ws }
  }
  for (const kind of ['ludo', 'snake']) {
    const a = await connect(),
      b = await connect()
    const { room } = await a.call('create', { n: 2, kind })
    const guest = await b.call('join', { room })
    assert.equal(guest.kind, kind)
    assert.equal(guest.me, 1)
    const before = await a.call('poll', { room })
    assert(a.notices.includes(room))
    assert.equal(before.phase, 'roll')
    assert.equal(before.me, 0)
    const rolled = await a.call('roll', { room, seq: before.seq })
    assert.equal(rolled.rollNo, 1)
    const replay = await a.call('roll', { room, seq: before.seq })
    assert.equal(replay.rollNo, 1)
    await b.call('chat', { room, msg: 'Hello' })
    const sync = await http('/api/play', { op: 'poll', room, id: a.id })
    assert.equal(sync.chat[0].text, 'Hello')
    assert(!JSON.stringify(sync).includes(b.id))
    assert(b.notices.includes(room))
    const brief = await b.call('poll', { room, ifVersion: sync.version })
    assert(brief.unchanged)
    console.log(
      kind,
      'poll data bytes full / unchanged',
      Buffer.byteLength(JSON.stringify(sync)),
      Buffer.byteLength(JSON.stringify(brief)),
    )
    for (let j = 0; j < 50; j++) await b.call('poll', { room, ifVersion: sync.version })
    b.ws.terminate()
    const restored = await connect(b.id)
    assert.equal((await restored.call('poll', { room })).me, 1)
    await restored.call('leave', { room })
    assert((await a.call('poll', { room })).p[1].bot)
  }
  assert.match(accountLogs, /GET \/api\/account authorization=absent status=200/)
  assert.match(accountLogs, /GET \/api\/account authorization=present status=401/)
  assert(!accountLogs.includes('bogus'))
  ms.sort((a, b) => a - b)
  console.log(
    'Loopback WS + HTTP, notifications, chat, takeover and stale rolls OK.',
    ms.length,
    'requests, p95',
    ms[Math.floor(0.95 * ms.length)].toFixed(2),
    'ms',
  )
} finally {
  clearTimeout(watchdog)
  for (const ws of clients) ws.terminate()
  server.kill()
}
