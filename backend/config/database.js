import mongoose from 'mongoose'
import { setTimeout as delay } from 'node:timers/promises'
import { startupHint, transientConnectionError } from '../utils/startup.js'
import { User, Room, Match, Report, Revocation } from '../models/index.js'
export function settings(env = process.env) {
  const production = env.NODE_ENV === 'production'
  const port = Number(env.PORT || 8080)
  const origins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid PORT')
  if (!['development', 'test', 'production'].includes(env.NODE_ENV || 'development'))
    throw Error('Invalid NODE_ENV')
  if (!env.FIREBASE_PROJECT_ID) throw Error('Set FIREBASE_PROJECT_ID')
  if (
    production &&
    (!env.FIREBASE_API_KEY || !env.FIREBASE_APP_ID || !env.FIREBASE_AUTH_DOMAIN || !origins.length)
  )
    throw Error('Configure Firebase and ALLOWED_ORIGINS for production')
  if (
    origins.some((o) => !/^https?:\/\/[\w.-]+(:\d+)?$/.test(o) || (production && !o.startsWith('https://')))
  )
    throw Error('Invalid ALLOWED_ORIGINS')
  const uri = env.MONGODB_URI
  if (!/^mongodb(\+srv)?:\/\/.+\/[a-zA-Z0-9_-]+(\?|$)/.test(uri || ''))
    throw Error('Set MONGODB_URI with a database name')
  if (
    production &&
    (!uri.startsWith('mongodb+srv://') ||
      /tls=false|ssl=false|invalidcertificates=true|invalidhostnames=true|tlsinsecure=true/i.test(uri))
  )
    throw Error('Use Atlas SRV with TLS')
  return { port, origins, production, uri }
}
export async function ping() {
  if (!ready()) return false
  try {
    await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 })
    return true
  } catch {
    return false
  }
}
export const ready = () => mongoose.connection.readyState === 1
export async function openWithRetry(open, wait = delay) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await open()
    } catch (err) {
      if (attempt >= 2 || !transientConnectionError(err)) throw err
      const seconds = 2 ** attempt
      console.warn(startupHint(err), 'Retrying in', seconds, 'seconds.')
      await wait(seconds * 1000)
    }
  }
}
export async function connect(uri) {
  mongoose.set('strictQuery', 'throw')
  mongoose.set('bufferCommands', false)
  await openWithRetry(() => mongoose.connect(uri, {
    maxPoolSize: 20,
    minPoolSize: 1,
    connectTimeoutMS: 5000,
    serverSelectionTimeoutMS: 8000,
    waitQueueTimeoutMS: 5000,
    autoIndex: false,
  }))
  if (!mongoose.connection.listenerCount('error'))
    mongoose.connection.on('error', () => console.error('Database connection error'))
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid') throw Error('A replica set is required')
  for (const m of [User, Room, Match, Report, Revocation]) await m.createIndexes()
}
export const disconnect = () => mongoose.disconnect()
