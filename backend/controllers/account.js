import { config } from '../lib/identity.js'
import { register, removeAccount } from '../services/users.js'
import { leaderboard, matchHistory, summary } from '../services/results.js'
import { User } from '../models/index.js'
import { check } from '../utils/errors.js'
export async function account(actor, params, body, authorization) {
  if (params.has('config')) return { firebase: config(process.env) }
  if (params.has('game')) {
    const game = params.get('game')
    check(['global', 'ludo', 'snake'].includes(game), 'Unknown game')
    return { rows: await leaderboard(game) }
  }
  const { uid, email, provider } = actor
  if (body) {
    check(uid, 'Sign in first', 401)
    if (body.deleteAccount === true || body.deleteProfile === true) {
      await removeAccount(actor, authorization, body.deleteAccount === true)
      return { deleted: true, signedIn: false }
    }
  }
  if (!uid) return { signedIn: false, email: '', provider, stats: [], name: '' }
  let user = await register(actor)
  if (body) {
    const change = {}
    if ('name' in body) {
      const name = typeof body.name === 'string' ? body.name.trim().replace(/ +/g, ' ') : ''
      check(
        /^[A-Za-z][A-Za-z0-9 _-]{2,13}$/.test(name),
        'Use 3–14 letters, numbers, spaces, _ or -. Start with a letter.',
      )
      change.name = name
      change.nameKey = name.toLowerCase()
    }
    for (const key of ['skin', 'color'])
      if (key in body) {
        check([0, 1, 2, 3].includes(body[key]), 'Invalid token')
        change[key] = body[key]
      }
    check(Object.keys(change).length, 'Select a profile change')
    user = await User.findOneAndUpdate(
      { uid },
      { $set: change },
      { returnDocument: 'after', runValidators: true },
    ).lean()
  }
  const { name, playerId, skin, color } = user
  return {
    signedIn: true,
    provider,
    email,
    playerId,
    name,
    skin,
    color,
    stats: ['ludo', 'snake', 'global'].map((k) => summary(k, user[k])),
    history: await matchHistory(playerId),
  }
}
