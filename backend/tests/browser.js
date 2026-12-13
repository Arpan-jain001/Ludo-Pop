import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { start } from '../server.js'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
process.env.LOCAL_PREVIEW = '1'
const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
let app
try {
  app = await start({ port: 0, host: '127.0.0.1', uri: db.getUri('browser'), origins: [] })
  const child = spawn(process.execPath, ['browser-test.mjs'], {
    cwd: '../frontend',
    stdio: 'inherit',
    env: { ...process.env, TEST_ORIGIN: 'http://127.0.0.1:' + app.server.address().port },
  })
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 1
} finally {
  await app?.close()
  await db.stop()
}
