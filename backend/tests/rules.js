import { fresh, roll, move, tick, choices, localGame } from '../lib/rules.js'
import assert from 'node:assert/strict'
import { Rooms } from '../services/rooms.js'
import { account } from '../controllers/account.js'
import { failure } from '../utils/errors.js'
import { User, Match, Room } from '../models/index.js'
import { identity } from '../testIdentity.mjs'
import { parse } from '../validators/play.js'
let clock = Date.now()
const rooms = new Rooms(
  () => {},
  () => clock,
)
async function handle(req, play) {
  try {
    const body = req.method === 'POST' ? parse(await req.text()) : null
    const actor = await identity(req)
    return Response.json(
      await (play ? rooms.play(body, actor) : account(actor, new URL(req.url).searchParams, body)),
    )
  } catch (err) {
    const { status, data } = failure(err)
    return Response.json(data, { status })
  }
}
const POST = (req) => handle(req, true)
const accounts = { GET: (req) => handle(req), POST: (req) => handle(req) }
try {
  for (let n = 2; n <= 4; n++)
    for (let k = 0; k < 50; k++) {
      let g = fresh('cpu', n, 'test', 0)
      tick(g, 11999, () => 6)
      assert.equal(g.phase, 'roll')
      tick(g, 12000, () => 6)
      assert.equal(g.phase, 'walk')
      tick(g, g.until)
      assert.equal(g.p[0].t[0], 0)
      for (let j = 0; g.phase !== 'win' && j < 5000; j++) tick(g, g.until)
      assert.equal(g.phase, 'win')
      assert(g.p[g.turn].t.every((v) => v === 56))
    }
  console.log('150 matches completed')
  async function call(op, id, n, room, msg) {
    const r = await POST(
      new Request('http://localhost', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ op, id, n, room, msg }),
      }),
    )
    return r.json()
  }
  for (let n = 2; n <= 4; n++) {
    let ids = Array.from({ length: n }, () => crypto.randomUUID())
    let { room } = await call('create', ids[0], n)
    await Promise.all(ids.slice(1).map((id) => call('join', id, n, room)))
    let g = await call('poll', ids[0], n, room)
    assert.equal(g.phase, 'roll')
    assert.equal(g.p.length, n)
    assert(!g.p[0].id)
    assert((await call('join', crypto.randomUUID(), n, room)).error)
    await call('chat', ids[0], n, room, 'hello')
    assert.equal((await call('poll', ids[1], n, room)).chat[0].text, 'hello')
    let pool = await Promise.all(ids.map((id) => call('world', id, n)))
    assert(pool.every((x) => x.room === pool[0].room))
    assert.equal((await call('poll', ids[0], n, pool[0].room)).phase, 'roll')
  }
  console.log('room codes, simultaneous joins, overflow protection, chat and world passed')
  for (let kind of ['ludo', 'snake'])
    for (let n of [2, 3, 4]) {
      for (let col of [0, 1, 2, 3]) {
        let g = fresh('cpu', n, 'x', 0, { name: 'Arpan', color: col }, kind)
        assert.equal(g.p[0].color, col)
        assert.equal(new Set(g.p.map((a) => a.color)).size, n)
        for (let i = 0; i < n - 1; i++) {
          assert.equal(g.turn, i)
          g.p[i].t = kind === 'snake' ? [99] : [56, 56, 56, 55]
          roll(g, 0, 1)
          assert.equal(g.phase, 'walk')
          tick(g, g.until)
          assert.equal(g.phase === 'win', i === n - 2)
          assert.equal(g.ranks[i], i)
        }
        assert.equal(g.ranks.at(-1), n - 1)
      }
      for (let run = 0; run < 100; run++) {
        const x = fresh('cpu', n, 'x', 0, {}, kind)
        for (let i = 0; i < 5000 && x.phase !== 'win'; i++) {
          assert(!x.ranks.includes(x.turn))
          tick(x, x.until)
        }
        assert.equal(new Set(x.ranks).size, n)
      }
    }
  console.log('Both games: ranks, all colors, 2/3/4 players, 600 full simulations passed')
  async function online(op, id, kind, color, room) {
    const r = await POST(
      new Request('http://localhost', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ op, id, n: 2, name: 'Player', kind, color, room }),
      }),
    )
    return r.json()
  }
  let id1 = crypto.randomUUID(),
    id2 = crypto.randomUUID()
  let s1 = await online('world', id1, 'snake', 3),
    l1 = await online('world', id2, 'ludo', 3)
  assert.notEqual(s1.room, l1.room)
  let s2 = await online('world', crypto.randomUUID(), 'snake', 3)
  assert.equal(s2.room, s1.room)
  assert.equal(s2.p[0].color, 3)
  assert.notEqual(s2.p[1].color, 3)
  let invite = await online('create', id1, 'snake', 1)
  assert((await online('join', id2, 'snake', 1, invite.room)).error)
  let joined = await online('join', id2, 'snake', 2, invite.room)
  assert.equal(joined.kind, 'snake')
  assert.equal(joined.phase, 'roll')
  console.log('Separate game queues, room profiles and color conflict tests passed')
  for (let skin = 0; skin <= 3; skin++) {
    const g = fresh('cpu', 4, 'test', 0, { skin })
    assert.equal(g.p[0].skin, skin)
    tick(g, g.until, () => 4)
    assert.equal(g.rollNo, 1)
    assert.equal(g.p[0].lastDie, 4)
    tick(g, g.until)
    assert.equal(g.turn, 1)
    assert.equal(g.rollNo, 1)
  }
  const api = async (body) =>
    (
      await POST(
        new Request('http://localhost', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
      )
    ).json()
  let host = crypto.randomUUID(),
    guest = crypto.randomUUID()
  let { room } = await api({ op: 'create', name: 'Player A', id: host, n: 2, color: 1, skin: 3 })
  let match = await api({ op: 'join', room, id: guest, color: 2, skin: 1 })
  assert.deepEqual(
    match.p.map((p) => p.skin),
    [3, 1],
  )
  let blocked = await api({ op: 'roll', room, id: guest, seq: match.seq })
  assert.equal(blocked.die, 0)
  let valid = await api({ op: 'roll', room, id: host, seq: match.seq })
  assert.equal(valid.rollNo, 1)
  assert.equal(valid.p[0].lastDie, valid.die)
  assert.equal((await api({ op: 'roll', room, id: host, seq: match.seq })).rollNo, 1)
  console.log('Profile, dice lock, roll counter and stale roll prevention passed')
  const list = [0, 2, 1, 3].map((color, i) => ({ name: 'Test' + i, color, skin: i }))
  for (let n = 2; n <= 4; n++)
    for (const kind of ['ludo', 'snake']) {
      const p = localGame(list.slice(0, n), kind, 0)
      assert(p.p.every((a) => !a.bot))
      tick(p, 999999)
      assert.equal(p.phase, 'roll')
      for (let j = 0; p.phase !== 'win' && j < 5000; j++) {
        assert.equal(p.me, p.turn)
        if (p.phase === 'roll') roll(p, 0, 1 + Math.floor(Math.random() * 6))
        if (p.phase === 'move') move(p, 0, choices(p)[0])
        tick(p, p.until)
      }
      assert.equal(p.ranks.length, n)
    }
  const cap = localGame(list.slice(0, 2), 'ludo', 0)
  cap.p[0].t[0] = 1
  cap.p[1].t[0] = 30
  roll(cap, 0, 3)
  assert.equal(cap.phase, 'walk')
  assert.deepEqual(cap.motion.hit, [{ seat: 1, j: 0, from: 30 }])
  tick(cap, cap.until)
  assert.equal(cap.p[1].t[0], -1)
  assert.equal(cap.p[0].t[0], 4)
  roll(cap, cap.until, 6)
  assert.equal(cap.phase, 'move')
  const ladd = localGame(list.slice(0, 2), 'snake', 0)
  roll(ladd, 0, 2)
  assert.equal(ladd.motion.jump, 21)
  tick(ladd, ladd.until)
  assert.equal(ladd.p[0].t[0], 21)
  ladd.p[1].t[0] = 95
  roll(ladd, 0, 2)
  tick(ladd, ladd.until)
  assert.equal(ladd.p[1].t[0], 63)
  console.log('Shared phone, capture, single move, snake and ladder passed')
  function request(uid, body) {
    return new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(uid ? { 'test-uid': uid } : {}) },
      body: JSON.stringify(body),
    })
  }
  assert.equal((await accounts.POST(request(null, { name: 'Test' }))).status, 401)
  for (let i of [1, 2])
    assert.equal((await accounts.POST(request('test' + i, { name: 'Player' + i }))).status, 200)
  for (const [code, row] of rooms.active)
    if (row.g.phase === 'wait' && row.g.mode === 'world') {
      await Room.deleteOne({ _id: code })
      rooms.forget(code)
    }
  let pair = [crypto.randomUUID(), crypto.randomUUID()]
  let data
  for (let i of [0, 1])
    data = await (
      await POST(
        request('test' + (i + 1), { op: 'world', id: pair[i], name: 'NotProfile', n: 2, kind: 'ludo' }),
      )
    ).json()
  assert.equal(data.p[0].name, 'Player1')
  assert(!data.p[0].uid)
  let obj = rooms.active.get(data.room).g
  obj.p[0].t = [56, 56, 56, 55]
  roll(obj, clock - 1000, 1)
  const deletedId = obj.p[0].playerId
  for (let i of [0, 1, 0]) await POST(request('test' + (i + 1), { id: pair[i], room: data.room, op: 'poll' }))
  const ranks = await (await accounts.GET(new Request('http://localhost?game=ludo'))).json()
  assert.equal(ranks.rows[0].name, 'Player1')
  assert.equal(ranks.rows[0].wins, 1)
  assert.equal(ranks.rows.length, 2)
  console.log('Auth boundary, verified profile, ranking and idempotent scoring passed')
  for (const kind of ['ludo', 'snake'])
    for (const first of [0, 1, 2, 3]) {
      const lineup = [0, 2, 3, 1].map((i) => ({ color: (i + first) % 4 }))
      const g = localGame(lineup, kind, 0)
      for (let i = 0; i < 8; i++) {
        assert.equal(g.p[g.turn].color, (first + i) % 4)
        roll(g, 0, 1)
        tick(g, g.until)
      }
    }
  const del = await accounts.POST(request('test1', { deleteProfile: true }))
  assert.equal(del.status, 200)
  assert.equal(await User.countDocuments({ uid: 'test1' }), 0)
  assert.equal(await Match.countDocuments({ 'entries.playerId': deletedId }), 0)
  console.log('Clockwise seating and profile deletion passed')
  const { perspective } = await import('../lib/perspective.js')
  for (const mode of ['friends', 'world', 'cpu', 'pass']) {
    for (const kind of ['ludo', 'snake'])
      for (const n of [2, 3, 4])
        for (let first = 0; first < 4; first++) {
          const p = [0, 2, 1, 3].slice(0, n).map((c) => ({ color: (first + c) % 4 }))
          for (let me = 0; me < n; me++) {
            const state = { p, me, mode, kind },
              raw = JSON.stringify(state)
            const v = perspective(state)
            if (['friends', 'world'].includes(mode)) {
              assert.equal(v.bottom[0], p[me].color)
              assert.equal(v.corner(p[me].color), 3)
            } else assert.equal(v.turns, 0)
            const corners = [
              [0, 0],
              [14, 0],
              [14, 14],
              [0, 14],
            ]
            for (const c of [0, 1, 2, 3]) {
              assert.deepEqual(v.point(corners[c]), corners[v.corner(c)])
              assert.equal([...v.top, ...v.bottom.toReversed()][v.corner(c)], c)
            }
            assert.equal(JSON.stringify(state), raw)
          }
        }
  }
  console.log('288 perspectives: seats, orientation, local modes, no shared state changes passed')
  for (let c = 0; c < 4; c++) {
    const diagonal = (c + 2) % 4
    const verifyPair = (g) => {
      assert.deepEqual(
        g.p.map((p) => p.color),
        [c, diagonal],
      )
      for (const me of [0, 1]) {
        const v = perspective({ ...g, me })
        assert.equal((v.corner(g.p[0].color) + 2) % 4, v.corner(g.p[1].color))
        if (['friends', 'world'].includes(g.mode)) {
          assert.equal(v.bottom[0], g.p[me].color)
          assert.equal(v.top[1], g.p[1 - me].color)
          assert.deepEqual(
            [v.top[0], v.bottom[1]].sort(),
            [0, 1, 2, 3].filter((k) => k !== c && k !== diagonal),
          )
        }
      }
    }
    verifyPair(fresh('cpu', 2, 'me', 0, { color: c }, 'ludo'))
    verifyPair(
      localGame(
        [
          { color: c, name: 'A' },
          { color: (c + 1) % 4, name: 'B' },
        ],
        'ludo',
        0,
      ),
    )
    for (const op of ['create', 'world']) {
      const owner = crypto.randomUUID()
      const lobby = await online(op, owner, 'ludo', c)
      const joined = await online(
        op === 'create' ? 'join' : 'world',
        crypto.randomUUID(),
        'ludo',
        op === 'create' ? c : (c + 1) % 4,
        lobby.room,
      )
      verifyPair(joined)
      verifyPair(await api({ op: 'poll', id: owner, room: lobby.room }))
    }
  }
  console.log('All four two-player Ludo modes: opposite starts and matching empty corners passed')

  assert.equal((await accounts.POST(request('test1', { name: 'NewPlayer' }))).status, 200)
  await POST(request('test2', { id: pair[1], room: data.room, op: 'poll' }))
  assert.equal(await Match.countDocuments({ 'entries.playerId': deletedId }), 0)
  {
    let actions = 0
    for (const mode of ['world', 'friends'])
      for (const kind of ['ludo', 'snake'])
        for (const n of [2, 3, 4]) {
          const ids = Array.from({ length: n }, () => crypto.randomUUID())
          let g
          for (let j = 0; j < n; j++) {
            g = await api({
              op: mode === 'world' ? 'world' : j ? 'join' : 'create',
              room: g?.room,
              id: ids[j],
              kind,
              n,
              color: [1, 3, 0, 2][j],
            })
            assert.equal(g.me, j)
            assert.equal(g.phase, j === n - 1 ? 'roll' : 'wait')
          }
          const room = g.room
          const send = (j, op, extra = {}) => api({ op, id: ids[j], room, seq: g.seq, ...extra })
          const reply = await send(0, 'chat', { msg: 'Good luck!' })
          assert.equal(reply.chat.length, 1)
          const seen = await send(n - 1, 'poll')
          assert.deepEqual(reply.chat, seen.chat)
          if (mode === 'world') assert((await send(1, 'chat', { msg: 'free text' })).error)
          for (let step = 0; step < 5000 && g.phase !== 'win'; step++) {
            const before = g.seq
            const t = g.turn
            assert(!g.ranks.includes(t))
            const manual = ['roll', 'move'].includes(g.phase) && step % 5 !== 0
            if (manual) {
              clock += 55
              for (const p of rooms.active.get(room).g.p) p.seen = clock
              const op = g.phase
              g = await send(t, op, op === 'move' ? { i: choices(g)[0] } : {})
            } else {
              clock = g.until
              for (const p of rooms.active.get(room).g.p) p.seen = clock
              g = await send((t + 1) % n, 'poll')
            }
            actions++
            assert.equal(g.seq, before + 1)
            assert(
              g.p.every(
                (p) =>
                  !p.id &&
                  !p.uid &&
                  p.t.every(
                    (v) => Number.isInteger(v) && (kind === 'ludo' ? v >= -1 && v <= 56 : v >= 0 && v <= 100),
                  ),
              ),
            )
            if (step % 17 === 0) {
              const resumed = await send(0, 'poll')
              assert.deepEqual(
                resumed.p.map((p) => p.t),
                g.p.map((p) => p.t),
              )
              assert.equal(resumed.turn, g.turn)
            }
          }
          assert.equal(g.phase, 'win')
          assert.equal(new Set(g.ranks).size, n)
          for (const j of g.ranks.slice(0, -1))
            assert(g.p[j].t.every((x) => x === (kind === 'ludo' ? 56 : 100)))
          for (let j = 0; j < n; j++) {
            const final = await send(j, 'poll')
            assert.deepEqual(final.ranks, g.ranks)
            assert.equal(final.me, j)
          }
        }
    console.log(
      '12 complete Friends/World matches across both games, 2–4 seats:',
      actions,
      'transitions passed',
    )
    const id = crypto.randomUUID(),
      idB = crypto.randomUUID()
    let r = await api({ op: 'create', id, n: 2 })
    const room = r.room
    await api({ op: 'join', room, id: idB })
    await api({ op: 'leave', room, id })
    r = await api({ op: 'poll', room, id: idB })
    assert(r.p[0].bot && r.rollNo === 1)
    assert((await api({ op: 'poll', id, room })).error)
    console.log('CPU takeover and departed seat removal passed')
    const errors = []
    const check = (ok, title) => {
      if (!ok) errors.push(title)
    }
    const m = await api({ op: 'chat', room, id: idB, msg: 'first' })
    const fast = await api({ op: 'chat', room, id: idB, msg: 'second' })
    check(fast.error || fast.chat.length === 2, 'rapid second chat silently dropped')
    const old = await api({ op: 'create', id, n: 2 })
    clock += 46000
    check(
      (await api({ op: 'join', room: old.room, id: idB })).error,
      'empty expired friend room accepted a join',
    )
    const stale = await api({ op: 'world', kind: 'snake', n: 2, id })
    clock += 9000
    const current = await api({ op: 'world', kind: 'snake', n: 2, id: idB })
    assert.equal(current.phase, 'wait')
    assert.equal(current.p.length, 1)
    assert((await api({ op: 'poll', id, room: stale.room })).error)
    const again = await api({ op: 'world', kind: 'snake', n: 2, id: idB })
    assert.equal(again.room, current.room)
    assert.equal(again.p.length, 1)
    const live = await api({ op: 'world', kind: 'snake', n: 2, id: crypto.randomUUID() })
    assert.equal(live.phase, 'roll')
    assert.equal(live.room, current.room)
    console.log('Stale queue, retry and live replacement passed')
    const invalid = await api({ op: 'create', id, n: 2 })
    check((await api({ op: 'unknown', id, room: invalid.room })).error, 'unknown operation accepted')
    for (const body of ['{', 'null']) {
      try {
        check(
          (
            await POST(
              new Request('http://localhost', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body,
              }),
            )
          ).status === 400,
          'bad input accepted',
        )
      } catch {
        errors.push('invalid request caused server exception')
      }
    }
    assert.deepEqual(errors, [])
    console.log('Chat cooldown, expired rooms and invalid request handling passed')
  }
  for (let color = 0; color < 4; color++) {
    const base = () => fresh('cpu', 2, 'test', 0, { color })
    const g = base()
    for (let j = 0; j < 3; j++) {
      roll(g, 0, 6)
      if (g.phase === 'move') move(g, 0, 0)
      tick(g, g.until)
    }
    assert.equal(g.turn, 1)
    assert.equal(g.p[0].t[0], 6)
    const s = base()
    s.p[0].t = [6, 55, 56, 56]
    s.p[1].t = [34, 34, 56, 56]
    roll(s, 0, 2)
    assert.deepEqual(s.motion.hit, [])
    tick(s, s.until)
    assert.equal(s.p[1].t[0], 34)
    const b = base()
    b.p[0].t = [54, 55, 56, 56]
    roll(b, 0, 3)
    assert.equal(b.phase, 'skip')
    const m = base()
    m.p[0].t = [1, 55, 56, 56]
    roll(m, 0, 1)
    assert.equal(m.phase, 'move')
    move(m, 1, 3)
    assert.equal(m.phase, 'move')
    tick(m, 9999)
    assert.equal(m.phase, 'move')
    tick(m, 10000)
    assert.equal(m.motion.i, 1)
    tick(m, m.until)
    assert.equal(m.turn, 0)
    assert.equal(m.p[0].t[1], 56)
  }
  const transitions = {
    2: 21,
    6: 36,
    12: 30,
    42: 64,
    45: 76,
    52: 90,
    74: 96,
    97: 63,
    92: 69,
    81: 59,
    75: 33,
    56: 23,
    39: 4,
    27: 9,
  }
  for (let from = 0; from < 100; from++)
    for (let die = 1; die <= 6; die++) {
      const g = fresh('cpu', 2, 'test', 0, {}, 'snake')
      g.p[0].t[0] = from
      roll(g, 0, die)
      tick(g, g.until)
      const end = from + die
      assert.equal(g.p[0].t[0], end > 100 ? from : transitions[end] || end)
      assert.equal(g.phase === 'win', end === 100)
    }
  console.log('Ludo safe squares, third six, exact home, timed move and 600 Snakes rolls passed')
  const accountReq = new Request('http://localhost', {
    headers: { 'test-uid': 'test2', 'test-email': 'player@example.test' },
  })
  const profile = await (await accounts.GET(accountReq)).json()
  assert.equal(profile.name, 'Player2')
  assert.equal(profile.email, 'player@example.test')
  assert.equal(profile.stats[0].games, 1)
  assert.equal((await accounts.POST(request('test3', { name: 'player2' }))).status, 409)
  assert.equal((await accounts.POST(request('test3', null))).status, 400)
  assert.equal((await accounts.POST(request('test3', { name: 'A' }))).status, 400)
  assert(
    !(await (await accounts.GET(new Request('http://localhost?game=ludo'))).text()).includes(
      'player@example.test',
    ),
  )
  console.log('Private email, profile results, duplicate and invalid names passed')
  const swift = fresh('cpu', 2, 'p', 0)
  swift.p[0].t = [1, 9, -1, -1]
  roll(swift, 0, 5)
  move(swift, 0, 1)
  assert.equal(swift.motion.lead, 0)
  assert.equal(swift.until, 440)
  tick(swift, 439)
  assert.equal(swift.phase, 'walk')
  tick(swift, 440)
  assert.equal(swift.p[0].t[1], 14)
  const auto = fresh('cpu', 2, 'p', 0)
  auto.p[0].t = [0, -1, -1, -1]
  roll(auto, 0, 5)
  assert.equal(auto.until, 525)
  console.log('Five steps: selected 440 ms, automatic 525 ms')
} finally {
  await rooms.close()
}
