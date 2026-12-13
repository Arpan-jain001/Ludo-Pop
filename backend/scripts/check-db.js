import mongoose from 'mongoose'
import { settings } from '../config/database.js'
import { startupHint } from '../utils/startup.js'

// Diagnostic only. Do not initialize collections, indexes or the room manager.
let client
try {
  const { uri } = settings()
  client = new mongoose.mongo.MongoClient(uri, { connectTimeoutMS: 5000, serverSelectionTimeoutMS: 8000, maxPoolSize: 1 })
  await client.connect()
  await client.db().command({ ping: 1 })
  const hello = await client.db().admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid') throw Error('A replica set is required')
  console.log('MongoDB connection, ping and replica set checks passed.')
} catch (error) {
  console.error('Database check failed.', startupHint(error))
  process.exitCode = 1
} finally {
  await client?.close()
}
