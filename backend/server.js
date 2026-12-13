import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { settings, connect, disconnect } from './config/database.js'
import { route } from './routes/api.js'
import { guard } from './middleware/limits.js'
import { live } from './sockets/live.js'
import { Rooms } from './services/rooms.js'
import { failure, check } from './utils/errors.js'
import { startupHint } from './utils/startup.js'
export async function start(options = settings()) {
  const logStartup = process.env.LOG_LEVEL !== 'error'
  const rooms = new Rooms()
  let initialized = false
  const limits = guard(options)
  const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    // Distinguish the guest startup request from sign-in without logging credentials.
    if (process.env.LOG_LEVEL !== 'error' && req.method === 'GET' && req.url === '/api/account') {
      const auth = req.headers.authorization ? 'present' : 'absent'
      res.once('finish', () => console.log(`GET /api/account authorization=${auth} status=${res.statusCode}`))
    }
    function json(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff')
      if (req.url === '/ready') res.setHeader('X-LudoPop-Service', 'api')
      check(limits.allow(req), 'Origin or protocol refused', 403)
      check(limits.limit(req), 'Slow down', 429)
      if (req.headers.origin) {
        res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
        res.setHeader('Vary', 'Origin')
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      }
      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        return res.end()
      }
      if (!initialized && req.url !== '/health') return json(503, { error: 'Database is starting' })
      const preview = !options.production && process.env.LOCAL_PREVIEW === '1'
      if (req.url === '/privacy' || (req.url === '/' && preview)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        return res.end(
          readFileSync(
            new URL(req.url === '/' ? '../frontend/preview.html' : './privacy.html', import.meta.url),
          ),
        )
      }
      if (req.method === 'POST')
        check(req.headers['content-type']?.split(';')[0] === 'application/json', 'JSON required', 415)
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 4096) return json(413, { error: 'Too large' })
        chunks.push(chunk)
      }
      json(
        200,
        await route(rooms, req.url, req.method, Buffer.concat(chunks).toString(), req.headers.authorization),
      )
    } catch (err) {
      const r = failure(err)
      json(r.status, r.data)
    }
  })
  // Reserve the port first. A duplicate process must never run room recovery.
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject).listen(options.port, options.host || '0.0.0.0', () => {
        server.off('error', reject)
        resolve()
      })
    })
    if (logStartup) console.log('Connecting to MongoDB...')
    await connect(options.uri)
    if (logStartup) console.log('MongoDB connected')
    await rooms.recover()
    initialized = true
  } catch (error) {
    limits.stop()
    if (server.listening) {
      server.close()
      server.closeAllConnections()
    }
    await rooms.close()
    throw error
  }
  const stopSockets = live(server, rooms, limits)
  if (logStartup) console.log('Ludo Pop server started on port', server.address().port)
  return {
    rooms,
    server,
    async close() {
      stopSockets()
      limits.stop()
      await new Promise((resolve) => server.close(resolve))
      await rooms.close()
      await disconnect()
    },
  }
}
async function reportRunningServer(port) {
  try {
    const res = await fetch('http://127.0.0.1:' + port + '/ready', {
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
    })
    if (res.headers.get('x-ludopop-service') !== 'api') return false
    if (res.ok && (await res.json()).ok) {
      console.log('Ludo Pop is already running on port', port, 'and MongoDB is ready.')
    } else {
      console.error('Ludo Pop is already running on port', port, 'but MongoDB is not ready. Run npm run db:check.')
      process.exitCode = 1
    }
    return true
  } catch {
    return false
  }
}
export async function main(options, cleanup) {
  try {
    options ??= settings()
    const app = await start(options)
    let closing = false
    const stop = async () => {
      if (closing) return
      closing = true
      await app.close()
      await cleanup?.()
    }
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop)
  } catch (error) {
    if (error.code === 'EADDRINUSE' && !options?.production && !cleanup && await reportRunningServer(options.port)) return
    console.error('Startup failed.', startupHint(error))
    await disconnect()
    await cleanup?.()
    process.exitCode = 1
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
