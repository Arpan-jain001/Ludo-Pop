import mongoose from 'mongoose'
import { Room } from '../models/index.js'
import { finish } from './results.js'
import { check } from '../utils/errors.js'
export const lifetime = 7200000
export function snapshot(code, g, version, expiresAt) {
  const { chat, ...state } = g
  return {
    _id: code,
    version,
    expiresAt: new Date(expiresAt),
    state,
    chat,
    slot: g.mode === 'world' && g.phase === 'wait' ? g.n + (g.kind === 'snake' ? 10 : 0) : null,
  }
}
export async function save(code, g, version, expiresAt) {
  const doc = snapshot(code, g, version + 1, expiresAt)
  const persist = async (session) => {
    if (version < 0) return Room.create([doc], { session })
    const r = await Room.replaceOne({ _id: code, version }, doc, { session, runValidators: true })
    check(r.matchedCount, 'Room changed. Reconnect.', 409)
  }
  if (g.phase === 'win' && !g.scored) {
    g.scored = true
    doc.state.scored = true
    await mongoose.connection.transaction(async (session) => {
      await persist(session)
      await finish(g, session)
    })
  } else await persist()
}
export async function drop(code, version) {
  const r = await Room.deleteOne({ _id: code, version })
  check(r.deletedCount, 'Room changed. Reconnect.', 409)
}
export async function load(code) {
  const row = await Room.findOne({ _id: code, expiresAt: { $gt: new Date() } }).lean()
  return row && unpack(row)
}
export const unpack = (row) => ({
  code: row._id,
  version: row.version,
  expiresAt: +row.expiresAt,
  g: { ...row.state, chat: row.chat },
})
export function restore() {
  return Room.find({ expiresAt: { $gt: new Date() }, 'state.phase': { $ne: 'win' } })
    .lean()
    .cursor()
}
