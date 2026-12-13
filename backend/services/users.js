import mongoose from 'mongoose'
import { User, Match, Revocation } from '../models/index.js'
import { digest } from '../middleware/auth.js'
import { check } from '../utils/errors.js'
export async function register(actor) {
  if (!actor.uid) return null
  const uid = actor.uid
  const update = { lastActive: new Date() }
  if (actor.photo) update.photo = actor.photo
  for (let i = 0; i < 4; i++) {
    const name = 'Pop' + crypto.randomUUID().slice(0, 8)
    try {
      return await User.findOneAndUpdate(
        { uid },
        { $set: update, $setOnInsert: { uid, name, nameKey: name.toLowerCase() } },
        { upsert: true, returnDocument: 'after', runValidators: true },
      ).lean()
    } catch (e) {
      if (e.code !== 11000 || i === 3) throw e
    }
  }
}
export async function removeAccount(actor, authorization, full) {
  const { uid } = actor
  if (full) {
    check(
      actor.authTime * 1000 > Date.now() - 300000,
      'Log out and sign in again before deleting your account.',
      403,
    )
    check(process.env.FIREBASE_API_KEY, 'Account removal unavailable', 503)
    const response = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:delete?key=' +
        encodeURIComponent(process.env.FIREBASE_API_KEY),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: authorization.slice(7) }),
        signal: AbortSignal.timeout(8000),
      },
    )
    check(response.ok, 'Firebase could not delete the account. Sign in again.', 409)
  }
  await mongoose.connection.transaction(async (session) => {
    const user = await User.findOneAndDelete({ uid }, { session })
    if (user) {
      const playerId = user.playerId
      await Match.deleteMany({ 'entries.playerId': playerId, entries: { $size: 1 } }, { session })
      await Match.updateMany(
        { 'entries.playerId': playerId },
        { $pull: { entries: { playerId } } },
        { session },
      )
    }
    await Revocation.updateOne({ _id: digest(uid) }, { $set: { at: new Date() } }, { session, upsert: true })
  })
}
