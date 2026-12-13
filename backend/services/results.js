import { User, Match } from '../models/index.js'
export function summary(game, { games, wins }) {
  return {
    game,
    games,
    wins,
    losses: games - wins,
    winRate: games ? Math.round((wins * 1000) / games) / 10 : 0,
  }
}
export async function leaderboard(game) {
  const rows = await User.find({ [game + '.games']: { $gt: 0 } })
    .sort({ [game + '.wins']: -1, [game + '.games']: 1, nameKey: 1 })
    .limit(30)
    .select('-_id name ' + game)
    .lean()
  return rows.map((p, i) => ({ rank: i + 1, name: p.name, ...summary(game, p[game]) }))
}
export async function matchHistory(playerId) {
  const matches = await Match.find({ 'entries.playerId': playerId })
    .select({ _id: 0, kind: 1, mode: 1, n: 1, endedAt: 1, 'entries.$': 1 })
    .sort({ endedAt: -1 }).limit(20).lean()
  return matches.map((m) => ({
    kind: m.kind,
    mode: m.mode,
    players: m.n,
    endedAt: m.endedAt,
    place: m.entries.find((e) => e.playerId === playerId).place,
  }))
}
// Must run inside the same transaction as the final room version.
export async function record(result, session) {
  if (!result.entries.length) return
  const write = await Match.updateOne(
    { _id: result._id },
    { $setOnInsert: result },
    { session, upsert: true, runValidators: true },
  )
  if (!write.upsertedCount || result.mode !== 'world') return
  const updates = result.entries.map(({ playerId, place }) => {
    const inc = {}
    for (const game of ['global', result.kind]) {
      inc[game + '.games'] = 1
      if (place === 1) inc[game + '.wins'] = 1
    }
    return { updateOne: { filter: { playerId }, update: { $inc: inc, $currentDate: { lastActive: true } } } }
  })
  await User.bulkWrite(updates, { session })
}
export async function finish(g, session) {
  const eligible = g.ranks.flatMap((index, i) => {
    const { playerId, forfeit } = g.p[index]
    return playerId && !forfeit ? [{ playerId, place: i + 1 }] : []
  })
  if (!eligible.length) return
  const registered = await User.find({ playerId: { $in: eligible.map(p => p.playerId) } })
    .select('playerId -_id').session(session).lean()
  const entries = eligible.filter(p => registered.some(user => user.playerId === p.playerId))
  await record({ _id: g.matchkey, kind: g.kind, mode: g.mode, n: g.n, entries, endedAt: new Date() }, session)
}
