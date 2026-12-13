import mongoose from 'mongoose'
const { Schema, model } = mongoose
const requiredString = { type: String, required: true }
const counter = { type: Number, default: 0, min: 0, validate: Number.isSafeInteger }
const total = new Schema({ games: counter, wins: counter }, { _id: false })
const stats = { type: total, default: () => ({}) }
const token = { type: Number, enum: [0, 1, 2, 3], default: 0 }
const user = new Schema(
  {
    uid: { ...requiredString, unique: true, maxlength: 137 },
    playerId: { ...requiredString, unique: true, default: () => crypto.randomUUID() },
    name: { ...requiredString, match: /^[A-Za-z][A-Za-z0-9 _-]{2,13}$/ },
    nameKey: { ...requiredString, unique: true },
    photo: { type: String, maxlength: 2048 },
    color: token,
    skin: token,
    global: stats,
    ludo: stats,
    snake: stats,
    createdAt: { type: Date, default: Date.now },
    lastActive: { type: Date, default: Date.now },
  },
  { optimisticConcurrency: true },
)
for (const game of ['global', 'ludo', 'snake'])
  user.index({ [game + '.wins']: -1, [game + '.games']: 1, nameKey: 1 })
export const User = model('User', user)
export const ChatMessage = new Schema(
  {
    by: { type: Number, required: true, enum: [0, 1, 2, 3] },
    at: { type: Number, required: true },
    text: { ...requiredString, maxlength: 140 },
  },
  { _id: false },
)
function validState(g) {
  if (
    !['ludo', 'snake'].includes(g.kind) ||
    ![2, 3, 4].includes(g.n) ||
    !Array.isArray(g.p) ||
    !g.p.length ||
    g.p.length > g.n
  )
    return false
  if (
    !['world', 'friends'].includes(g.mode) ||
    !Number.isSafeInteger(g.seq) ||
    g.seq < 0 ||
    !Number.isSafeInteger(g.until)
  )
    return false
  if (
    !['wait', 'roll', 'move', 'walk', 'travel', 'skip', 'win'].includes(g.phase) ||
    !g.p[g.turn] ||
    (g.phase !== 'wait' && g.p.length !== g.n)
  )
    return false
  if (
    !g.matchkey ||
    !Array.isArray(g.ranks) ||
    g.ranks.some((i) => !Number.isInteger(i) || !g.p[i]) ||
    new Set(g.ranks).size !== g.ranks.length
  )
    return false
  if (new Set(g.p.map((p) => p.color)).size !== g.p.length) return false
  return g.p.every(
    (p) =>
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      [0, 1, 2, 3].includes(p.color) &&
      Number.isFinite(p.seen) &&
      Array.isArray(p.t) &&
      p.t.length === (g.kind === 'ludo' ? 4 : 1) &&
      p.t.every((v) => Number.isInteger(v) && (g.kind === 'ludo' ? v >= -1 && v <= 56 : v >= 0 && v <= 100)),
  )
}
const room = new Schema(
  {
    _id: { type: String, match: /^[A-Z2-9]{6}$/ },
    slot: Number,
    version: counter,
    expiresAt: { type: Date, required: true, expires: 0 },
    state: { type: Schema.Types.Mixed, required: true, validate: validState },
    chat: { type: [ChatMessage], validate: (a) => a.length <= 30 },
  },
  { versionKey: false },
)
room.index({ slot: 1 }, { unique: true, partialFilterExpression: { slot: { $type: 'number' } } })
export const Room = model('Room', room)
const result = new Schema(
  { playerId: requiredString, place: { type: Number, enum: [1, 2, 3, 4], required: true } },
  { _id: false },
)
const match = new Schema(
  {
    _id: requiredString,
    kind: { type: String, enum: ['ludo', 'snake'], required: true },
    mode: { type: String, enum: ['world', 'friends'], required: true },
    n: { type: Number, enum: [2, 3, 4] },
    endedAt: Date,
    entries: [result],
  },
  { versionKey: false },
)
match.index({ 'entries.playerId': 1, endedAt: -1 })
export const Match = model('Match', match)
export const Report = model(
  'Report',
  new Schema({
    _id: requiredString,
    match: requiredString,
    by: requiredString,
    target: requiredString,
    message: ChatMessage,
    createdAt: { type: Date, default: Date.now, expires: 30 * 86400 },
  }),
)
export const Revocation = model(
  'Revocation',
  new Schema({ _id: requiredString, at: { type: Date, required: true, expires: 7200 } }),
)
