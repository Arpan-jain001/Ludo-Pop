import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { main } from '../server.js'
import { settings } from '../config/database.js'
if (process.env.NODE_ENV === 'production') throw Error('Local development only')
const rs = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
console.log('Temporary local MongoDB. Data is discarded on shutdown.')
await main(
  settings({ FIREBASE_PROJECT_ID: 'local-dev', ...process.env, MONGODB_URI: rs.getUri('ludopop_dev') }),
  () => rs.stop(),
)
