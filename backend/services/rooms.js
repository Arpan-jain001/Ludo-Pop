import { randomInt } from 'node:crypto'
import { fresh, move, tick } from '../lib/rules.js'
import { grace, join, leave, view } from '../game/seats.js'
import { chat } from '../game/chat.js'
import { validate } from '../validators/play.js'
import { register } from './users.js'
import * as store from './store.js'
import { Locks } from '../utils/locks.js'
import { check } from '../utils/errors.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const generate = () => Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
const slot = (g) => g.kind + '/' + g.n
const waiting = (g) => g.mode === 'world' && g.phase === 'wait'
export class Rooms {
  active = new Map()
  queues = new Map()
  locks = new Locks()
  closed = false
  constructor(notify = () => {}, clock = Date.now) {
    this.notify = notify
    this.clock = clock
  }
  async recover() {
    for await (const doc of store.restore()) {
      const row = store.unpack(doc)
      const now = this.clock()
      // World entrants must reconnect after a restart to join the live queue.
      if (waiting(row.g)) {
        await store.drop(row.code, row.version)
        continue
      }
      if (row.g.phase !== 'wait') for (const p of row.g.p) p.seen = now
      this.install(row)
    }
  }
  forget(code) {
    const row = this.active.get(code)
    if (!row) return
    clearTimeout(row.timer)
    this.active.delete(code)
    if (this.queues.get(slot(row.g)) === code) this.queues.delete(slot(row.g))
  }
  install(row) {
    this.forget(row.code)
    if (this.closed || row.g.phase === 'win') return
    this.active.set(row.code, row)
    if (waiting(row.g)) this.queues.set(slot(row.g), row.code)
    this.schedule(row)
  }
  schedule(row, retry = false) {
    clearTimeout(row.timer)
    if (this.closed || row.g.phase === 'win') return
    const { g, code } = row
    const due = Math.min(
      row.expiresAt,
      g.phase === 'wait' ? Infinity : g.until,
      ...g.p.filter((p) => !p.bot).map((p) => p.seen + grace(g)),
    )
    row.timer = setTimeout(
      () =>
        this.locks.run(code, async () => {
          if (this.active.get(code) !== row) return
          try {
            const result = await this.advance(row)
            if (result === row) this.schedule(row)
          } catch {
            if (this.active.get(code) === row) this.schedule(row, true)
          }
        }),
      retry ? 1000 : Math.max(1, due - this.clock()),
    ).unref()
  }
  async commit(row, g) {
    const { code, version } = row
    if (!g.p.some((p) => !p.bot) && g.phase !== 'win') {
      await store.drop(code, version)
      this.forget(code)
      this.notify(null, code)
      return null
    }
    const expiresAt = this.clock() + store.lifetime
    try {
      await store.save(code, g, version, expiresAt)
    } catch (err) {
      if (err.status === 409) {
        this.forget(code)
        const current = await store.load(code)
        if (current) this.install(current)
      }
      throw err
    }
    const next = { code, g, version: version + 1, expiresAt }
    this.install(next)
    this.notify(next, code)
    return next
  }
  async advance(row) {
    const now = this.clock()
    if (!row) return null
    if (row.expiresAt <= now) {
      this.forget(row.code)
      return null
    }
    const original = row.g
    if (original.phase === 'win') return row
    const expired = (p) => !p.bot && now - p.seen >= grace(original)
    if (!original.p.some(expired) && (original.phase === 'wait' || now < original.until)) return row
    const g = structuredClone(original)
    for (const p of g.p.filter(expired)) leave(g, p, now)
    if (g.phase !== 'wait') tick(g, now)
    return this.commit(row, g)
  }
  async play(body, actor) {
    validate(body)
    const { op, id, n, kind = 'ludo', skin, color } = body
    if (!['world', 'join', 'create'].includes(op)) return this.access(body, actor)
    const user = await register(actor)
    const profile = { uid: user?.uid, playerId: user?.playerId, name: user?.name, skin, color }
    if (op === 'join') return this.access(body, actor, profile)
    return this.locks.run('admit', async () => {
      // Serialize admission separately from turns, including retries after a lost ack.
      for (const row of this.active.values()) {
        if (waiting(row.g) && row.g.p.some((p) => this.clock() - p.seen >= grace(row.g))) {
          await this.locks.run(row.code, () => this.advance(this.active.get(row.code)))
          if (this.active.get(row.code) !== row) continue
        }
        const seat = row.g.p.find((p) => !p.bot && (p.id === id || (user && p.uid === user.uid)))
        if (!seat) continue
        if (
          seat.id === id &&
          ((body.actionId && seat.actions?.includes(body.actionId)) ||
            (op === 'world' && row.g.mode === 'world' && slot(row.g) === slot({ kind, n })) ||
            (op === 'create' && row.g.mode === 'friends' && row.g.phase === 'wait' && row.g.p[0] === seat))
        ) {
          return this.access({ ...body, op: 'poll', room: row.code }, actor)
        }
        if (row.g.mode === 'world' && op === 'world')
          check(false, 'Already in World. Leave the current match or search first.', 409)
      }
      const queued = op === 'world' && this.queues.get(slot({ kind, n }))
      if (queued) {
        try {
          return await this.access({ ...body, room: queued }, actor, profile)
        } catch (err) {
          if (err.status !== 410) throw err
        }
      }
      for (let attempt = 0; attempt < 6; attempt++) {
        const code = generate()
        if (this.active.has(code)) continue
        const g = fresh(op === 'world' ? 'world' : 'friends', n, id, this.clock(), profile, kind)
        g.matchkey = crypto.randomUUID()
        if (user) Object.assign(g.p[0], { uid: user.uid, playerId: user.playerId })
        if (body.actionId) g.p[0].actions = [body.actionId]
        try {
          return view(await this.commit({ code, version: -1 }, g), id)
        } catch (err) {
          if (err.code !== 11000) throw err
        }
      }
      check(false, 'Try again shortly', 503)
    })
  }
  async access(body, actor, profile) {
    const { room, id, op, seq, i, actionId } = body
    return this.locks.run(room, async () => {
      let row = this.active.get(room)
      if (!row) {
        row = await store.load(room)
        if (row) this.install(row)
      }
      row = await this.advance(row)
      check(row, 'Room not found or expired', 410)
      const now = this.clock()
      const prior = row.g.p.find((p) => p.id === id)
      if (op === 'join') check(row.g.mode === 'friends', 'Invalid room code')
      if (prior) check(!prior.uid || prior.uid === actor.uid, 'Sign in to resume this match', 403)
      else check(profile, 'Session expired', 410)
      if (prior) {
        prior.seen = now
        if (op === 'poll' && body.ifVersion === row.version)
          return { room, version: row.version, unchanged: true, now }
        if (
          op === 'poll' ||
          op === 'join' ||
          op === 'world' ||
          (actionId && prior.actions?.includes(actionId))
        )
          return view(row, id, body.knownChat)
        if (row.g.phase === 'win') return op === 'leave' ? { left: true } : view(row, id)
      }
      const g = structuredClone(row.g)
      if (!prior) join(g, id, profile, now)
      const a = g.p.find((p) => p.id === id)
      if (op === 'leave') {
        leave(g, a, now)
        if (g.phase !== 'wait') tick(g, now)
      }
      if (['chat', 'report', 'block'].includes(op)) await chat(g, a, body, now)
      if (op === 'roll' || op === 'move') {
        if (g.p[g.turn] !== a || seq !== g.seq || op !== g.phase) return view(row, id, body.knownChat)
        if (op === 'roll') {
          g.until = now
          tick(g, now)
        } else {
          move(g, now, i)
          check(g.seq !== seq, 'Choose a highlighted token')
        }
      }
      if (actionId) a.actions = [...(a.actions || []).slice(-15), actionId]
      const saved = await this.commit(row, g)
      return op === 'leave' ? { left: true } : view(saved, id, body.knownChat)
    })
  }
  async disconnected(code, id) {
    return this.locks.run(code, async () => {
      const row = this.active.get(code)
      if (!row || !waiting(row.g)) return
      const g = structuredClone(row.g)
      g.p = g.p.filter((p) => p.id !== id)
      if (g.p.length !== row.g.p.length) await this.commit(row, g)
    })
  }
  async close() {
    this.closed = true
    for (const row of this.active.values()) clearTimeout(row.timer)
    await this.locks.drain()
  }
}
