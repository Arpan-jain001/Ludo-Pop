import { opposite, player, start } from '../lib/rules.js'
import { check } from '../utils/errors.js'
export const grace = (g) => (g.phase === 'wait' && g.mode === 'world' ? 8500 : 45000)
export function join(g, id, profile, now) {
  check(g.phase === 'wait' && g.p.length < g.n, 'Room full or already started', 409)
  check(!profile.uid || !g.p.some((p) => p.uid === profile.uid), 'This account already has a seat', 409)
  const free = [0, 1, 2, 3].filter((c) => !g.p.some((p) => p.color === c))
  const diagonal = g.kind === 'ludo' && g.n === 2 && g.p.length === 1
  if (!diagonal && g.mode === 'friends' && profile.color != null)
    check(free.includes(profile.color), 'Color taken. Choose another token.')
  const color = diagonal ? opposite(g.p[0].color) : free.includes(profile.color) ? profile.color : free[0]
  const seat = player(id, color, g.n, now, false, { ...profile, color }, g.kind)
  if (profile.uid) Object.assign(seat, { uid: profile.uid, playerId: profile.playerId })
  g.p.push(seat)
  if (g.p.length === g.n) start(g, now)
}
export function leave(g, a, now) {
  if (g.phase === 'wait') g.p.splice(g.p.indexOf(a), 1)
  else if (g.phase !== 'win') {
    a.bot = true
    a.id = ''
    if (!g.ranks.includes(g.p.indexOf(a))) {
      a.name += ' CPU'
      a.forfeit = true
    }
    if (g.p[g.turn] === a && ['roll', 'move'].includes(g.phase)) g.until = now
  }
}
export function view(row, id, knownChat) {
  const { g, code: room, version } = row
  const me = g.p.findIndex((a) => a.id === id)
  check(me >= 0, 'Session expired', 410)
  const { matchkey, scored, chat, chatVersion = 0, ...state } = g
  return {
    ...state,
    me,
    room,
    version,
    now: Date.now(),
    chatVersion,
    chat: knownChat === chatVersion ? undefined : chat.filter((m) => !g.p[me].blocked?.includes(m.by)),
    p: g.p.map(({ color, skin, name, bot, t, lastDie }) => ({ color, skin, name, bot, t, lastDie })),
  }
}
