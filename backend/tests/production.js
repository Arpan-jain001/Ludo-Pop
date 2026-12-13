import { generateKeyPair, SignJWT } from 'jose'
import { identity } from '../lib/identity.js'
import assert from 'node:assert/strict'
import { Room, User, Match, Report } from '../models/index.js'
import { Rooms } from '../services/rooms.js'
import { account } from '../controllers/account.js'
import { settings } from '../config/database.js'
import { roll } from '../lib/rules.js'
import { save } from '../services/store.js'
const env = { FIREBASE_PROJECT_ID: 'unit' }
assert.throws(() => settings(env))
assert.throws(() => settings({ ...env, NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/test' }))
const { publicKey, privateKey } = await generateKeyPair('RS256')
const now = Math.floor(Date.now() / 1000)
async function verify(overrides = {}) {
  const token = await new SignJWT({
    email_verified: true,
    email: 'qa@example.test',
    auth_time: now,
    firebase: { sign_in_provider: 'google.com' },
    sub: 'tester',
    aud: 'unit',
    iss: 'https://securetoken.google.com/unit',
    iat: now,
    exp: now + 120,
    ...overrides,
  })
    .setProtectedHeader({ alg: 'RS256' })
    .sign(privateKey)
  return identity(
    new Request('http://localhost', { headers: { authorization: 'Bearer ' + token } }),
    env,
    publicKey,
  )
}
for (const invalid of [
  { exp: now - 10 },
  { email_verified: false },
  { iss: 'other' },
  { aud: 'other' },
  { auth_time: now + 500 },
  { firebase: { sign_in_provider: 'password' } },
])
  assert.equal(await verify(invalid), null)
const actor = await verify()
assert.equal(actor.uid, 'firebase:tester')
const params = new URLSearchParams()
const automatically = await account(actor, params)
assert(automatically.name && automatically.playerId)
const profile = await account(actor, params, {
  name: 'Champion',
  skin: 2,
  color: 3,
  email: 'untrusted',
  uid: 'no',
  wins: 222,
})
assert.equal(profile.email, 'qa@example.test')
assert.equal(profile.playerId, automatically.playerId)
assert.equal(profile.stats[2].wins, 0)
assert.equal(profile.skin, 2)
let t = Date.now()
const a = crypto.randomUUID(),
  b = crypto.randomUUID()
let rooms = new Rooms(undefined, () => t)
const call = (op, id, other = {}) => rooms.play({ op, id, ...other }, id === a ? actor : {})
try {
  const { room } = await call('world', a, { kind: 'snake', n: 2 })
  await assert.rejects(rooms.play({ op: 'poll', id: a, room }, {}))
  await assert.rejects(call('world', a, { kind: 'ludo', n: 3 }))
  const g = await call('world', b, { kind: 'snake', n: 2 })
  assert.equal(g.phase, 'roll')
  const msg = { room, msg: 'Nice move!', actionId: crypto.randomUUID() }
  const sent = await call('chat', b, msg)
  assert.equal((await call('chat', b, msg)).chat.length, 1)
  await assert.rejects(call('chat', crypto.randomUUID(), msg))
  await assert.rejects(call('chat', a, { room, msg: 'x'.repeat(141) }))
  await assert.rejects(call('chat', a, { room, msg: 'private text' }))
  const { at, by } = sent.chat[0]
  const blocked = await call('report', a, { room, at, by })
  assert.equal(blocked.chat.length, 0)
  assert.equal(await Report.countDocuments(), 1)
  assert.equal((await call('poll', b, { room })).chat.length, 1)
  await rooms.close()
  rooms = new Rooms(undefined, () => t)
  await rooms.recover()
  assert.equal((await call('poll', a, { room })).version, blocked.version)
  assert.equal((await call('poll', a, { room })).chat.length, 0)
  const row = rooms.active.get(room)
  await assert.rejects(save(room, row.g, row.version - 1, row.expiresAt), (e) => e.status === 409)
  const game = row.g
  game.p[0].t = [99]
  roll(game, t, 1)
  t = game.until
  const [end, replay] = await Promise.all([call('poll', a, { room }), call('poll', b, { room })])
  assert.deepEqual(end.ranks, [0, 1])
  assert.deepEqual(replay.ranks, [0, 1])
  const ranked = await account(actor, params)
  assert.equal(ranked.stats[2].wins, 1)
  assert.equal(ranked.history[0].place, 1)
  assert.equal((await Match.findOne()).entries.length, 1)
  assert.equal((await account({}, new URLSearchParams('game=global'))).rows[0].winRate, 100)
  const friends = await call('create', a, { n: 2 })
  await call('join', b, { room: friends.room })
  const live = rooms.active.get(friends.room).g
  live.p[0].t = [56, 56, 56, 55]
  roll(live, t, 1)
  t = live.until
  await call('poll', a, { room: friends.room })
  const after = await account(actor, params)
  assert.equal(after.history.length, 2)
  assert.equal(after.stats[2].games, 1)
  const next = await call('create', a, { n: 2 })
  await call('join', b, { room: next.room })
  for (let i = 0; i < 5; i++) {
    t += 10000
    await call('poll', a, { room: next.room })
  }
  assert((await call('poll', a, { room: next.room })).p[1].bot)
  const wait = await call('world', b, { n: 4 })
  await rooms.disconnected(wait.room, b)
  assert.equal(await Room.countDocuments({ _id: wait.room }), 0)
  const world = await call('world', a, { n: 2 })
  await call('world', b, { n: 2 })
  await call('leave', a, { room: world.room })
  const again = await call('world', a, { n: 2 })
  assert.notEqual(again.room, world.room)
  assert.equal(again.phase, 'wait')
  await call('leave', a, { room: again.room })
  assert.equal(await User.countDocuments(), 1)
  console.log(
    'Signed JWT fixtures, preferences, moderation, recovery, conflict, history, simultaneous finish, CPU grace and cancellation passed',
  )
} finally {
  await rooms.close()
}
