import { DatabaseSync, backup } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import mongoose from 'mongoose'
import { connect, disconnect, settings } from '../config/database.js'
import { User, Room, Match } from '../models/index.js'
import { snapshot, lifetime } from '../services/store.js'
import { digest } from '../middleware/auth.js'

function ensure(ok) {
  if (!ok) throw Error('Conflicting or invalid data')
}
export async function readSource(file, dir = 'backups') {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, 'before-' + Date.now() + '-' + crypto.randomUUID() + '.sqlite')
  const source = new DatabaseSync(file, { readOnly: true })
  try {
    await backup(source, path)
  } finally {
    source.close()
  }
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    ensure(db.prepare('pragma integrity_check').get().integrity_check === 'ok')
    const users = new Map(),
      results = new Map(),
      rooms = []
    const names = new Set()
    for (const { uid, name } of db.prepare('SELECT * FROM profiles').iterate()) {
      const nameKey = name.toLowerCase()
      ensure(!names.has(nameKey))
      names.add(nameKey)
      const totals = () => ({ wins: 0, games: 0 })
      users.set(uid, {
        uid,
        name,
        nameKey,
        playerId: 'legacy-' + digest(uid).slice(0, 32),
        global: totals(),
        snake: totals(),
        ludo: totals(),
      })
    }
    for (const row of db.prepare('SELECT * FROM finishes ORDER BY matchkey, place').iterate()) {
      const { matchkey, place, game, uid } = row
      const user = users.get(uid)
      ensure(user && ['snake', 'ludo'].includes(game))
      if (!results.has(matchkey))
        results.set(matchkey, { _id: matchkey, kind: game, mode: 'world', entries: [] })
      const result = results.get(matchkey)
      ensure(result.kind === game && !result.entries.some((e) => e.place === place))
      result.entries.push({ place, playerId: user.playerId })
      for (const key of [game, 'global']) {
        user[key].games++
        if (place === 1) user[key].wins++
      }
    }
    for (const row of db.prepare('SELECT * FROM matches').iterate()) {
      const g = JSON.parse(row.data)
      g.matchkey ??= 'legacy-' + row.code + '-' + row.touched
      g.kind ??= 'ludo'
      g.ranks ??= []
      if (g.phase === 'win' && !g.ranks.length)
        g.ranks = [g.turn, ...g.p.map((_, i) => i).filter((i) => i !== g.turn)]
      for (const p of g.p) {
        if (p.uid && users.has(p.uid)) p.playerId = users.get(p.uid).playerId
        if (p.bot && p.name.endsWith(' CPU')) p.forfeit = true
      }
      const result = results.get(g.matchkey)
      if (result) {
        result.n = g.n
        g.scored = true
      }
      rooms.push(snapshot(row.code, g, row.v, row.touched + lifetime))
    }
    const plan = [
      [User, [...users.values()], 'uid'],
      [Match, [...results.values()], '_id'],
      [Room, rooms, '_id'],
    ]
    for (const [Model, rows] of plan) for (const doc of rows) await new Model(doc).validate()
    console.log(
      'Verified snapshot',
      path,
      'profiles',
      users.size,
      'results',
      results.size,
      'rooms',
      rooms.length,
    )
    return plan
  } finally {
    db.close()
  }
}
// Insert only absent keys. Verify every source field before committing the import.
export async function migrate(plan, write = false) {
  await mongoose.connection.transaction(async (session) => {
    for (const [Model, rows, key] of plan)
      for (const doc of rows) {
        if (Model === Room && +doc.expiresAt <= Date.now()) continue
        const filter = { [key]: doc[key] }
        if (write)
          await Model.updateOne(filter, { $setOnInsert: doc }, { session, upsert: true, runValidators: true })
        const actual = await Model.findOne(filter).session(session).lean()
        ensure(actual && Object.entries(doc).every(([k, v]) => isDeepStrictEqual(actual[k], v)))
      }
  })
  console.log('Target verified')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    const mode = args[0] || '--dry-run'
    ensure(['--dry-run', '--apply', '--verify'].includes(mode) && args.length <= 2)
    const plan = await readSource(args[1] || process.env.DB_FILE || 'game.sqlite')
    if (mode !== '--dry-run') {
      const { uri } = settings()
      await connect(uri)
      await migrate(plan, mode === '--apply')
    }
  } catch {
    console.error(
      'Migration failed. Check source schema, target connectivity and key conflicts. Preserve the backup.',
    )
    process.exitCode = 1
  } finally {
    await disconnect()
  }
}
