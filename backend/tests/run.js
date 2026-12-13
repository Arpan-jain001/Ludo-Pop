import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { connect, disconnect } from '../config/database.js'
import { readSource, migrate } from '../scripts/migrate.js'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fresh } from '../lib/rules.js'
import assert from 'node:assert/strict'
import { User, Room, Match } from '../models/index.js'
const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
try {
  const dir = mkdtempSync(join(tmpdir(), 'ludo-migration-'))
  const file = join(dir, 'legacy.sqlite')
  const db = new DatabaseSync(file)
  for (const sql of ['0000_tables', '0001_profiles']) db.exec(readFileSync('drizzle/' + sql + '.sql', 'utf8'))
  db.exec(
    "INSERT INTO profiles VALUES('firebase:a','Demo');INSERT INTO finishes VALUES('prior','firebase:a','ludo',1)",
  )
  db.prepare("INSERT INTO matches VALUES('ABCDEF',NULL,0,?,?)").run(
    JSON.stringify(fresh('friends', 2, crypto.randomUUID(), Date.now())),
    Date.now(),
  )
  db.close()
  await connect(replica.getUri('migration_test'))
  if (existsSync('game.sqlite')) {
    const actual = await readSource('game.sqlite', dir)
    await migrate(actual, true)
    await migrate(actual)
  }
  await disconnect()
  await connect(replica.getUri('fixture_test'))
  const plan = await readSource(file, dir)
  for (const write of [true, true, false]) await migrate(plan, write)
  assert.equal(await Match.countDocuments(), 1)
  assert.equal((await User.findOne()).global.wins, 1)
  assert.equal(await Room.countDocuments(), 1)
  plan[0][1][0].name = 'Different'
  await assert.rejects(migrate(plan, true))
  assert.equal((await User.findOne()).name, 'Demo')
  await disconnect()
  await connect(replica.getUri('rules_test'))
  await import('./rules.js')
  await disconnect()
  await connect(replica.getUri('feature_test'))
  await import('./production.js')
  await disconnect()
  globalThis.testURI = replica.getUri('network_test')
  await import('./integration.js')
} finally {
  await disconnect()
  await replica.stop()
}
