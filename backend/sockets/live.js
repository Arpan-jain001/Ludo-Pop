import { WebSocketServer } from 'ws'
import { route } from '../routes/api.js'
import { failure } from '../utils/errors.js'
export function live(server, rooms, guard) {
  const peers = new WebSocketServer({ noServer: true, maxPayload: 12000, perMessageDeflate: false })
  const groups = new Map()
  let stopping = false
  function detach(ws) {
    const { code, id } = ws
    const group = groups.get(code)
    ws.code = null
    if (!group) return
    group.delete(ws)
    if (!group.size) groups.delete(code)
    if (!stopping && ![...group].some((s) => s.id === id)) rooms.disconnected(code, id).catch(() => {})
  }
  const beat = setInterval(() => {
    for (const ws of peers.clients) {
      if (!ws.alive) {
        ws.terminate()
        continue
      }
      ws.alive = false
      ws.ping()
    }
  }, 10000).unref()
  rooms.notify = (row, code) => {
    const group = groups.get(code)
    if (!group) return
    for (const ws of group) {
      if (ws.readyState !== 1) continue
      if (ws.bufferedAmount > 64000) {
        ws.terminate()
        continue
      }
      // The caller gets its own state in the ack. Others fetch authenticated views.
      if (ws.executing && !ws.dirty) {
        ws.dirty = true
        continue
      }
      ws.send(JSON.stringify({ changed: code, version: row?.version }))
    }
  }
  server.on('upgrade', (req, socket, head) => {
    if (stopping || req.url !== '/live' || !guard.allow(req) || !guard.limit(req)) return socket.destroy()
    peers.handleUpgrade(req, socket, head, (ws) => {
      let active = 0
      ws.alive = true
      ws.on('pong', () => (ws.alive = true))
      ws.on('error', () => ws.terminate())
      ws.on('close', () => detach(ws))
      ws.on('message', async (raw, binary) => {
        if (binary || active >= 5 || !guard.limit(req)) return ws.close(1008)
        let key, body, authorization
        try {
          ;({ key, body, authorization } = JSON.parse(raw))
        } catch {
          return ws.close(1008)
        }
        if (!Number.isSafeInteger(key) || typeof body !== 'string') return ws.close(1008)
        active++
        ws.executing = true
        try {
          const data = await route(rooms, '/api/play', 'POST', body, authorization)
          const { id } = JSON.parse(body)
          if (ws.readyState !== 1) {
            if (data.room && ![...(groups.get(data.room) || [])].some((p) => p.id === id))
              await rooms.disconnected(data.room, id)
            return
          }
          if (data.room !== ws.code || id !== ws.id) {
            detach(ws)
            if (data.room) {
              ws.code = data.room
              ws.id = id
              if (!groups.has(ws.code)) groups.set(ws.code, new Set())
              groups.get(ws.code).add(ws)
            }
          }
          ws.send(JSON.stringify({ key, status: 200, data }))
          if (ws.dirty && ws.code && rooms.active.get(ws.code)?.version !== data.version)
            ws.send(JSON.stringify({ changed: ws.code }))
        } catch (err) {
          if (ws.readyState === 1) ws.send(JSON.stringify({ key, ...failure(err) }))
        } finally {
          active--
          ws.executing = active > 0
          ws.dirty = false
        }
      })
    })
  })
  return () => {
    stopping = true
    clearInterval(beat)
    for (const ws of peers.clients) ws.terminate()
    peers.close()
  }
}
