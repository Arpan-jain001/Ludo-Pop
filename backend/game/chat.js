import { speech } from '../lib/rules.js'
import { check } from '../utils/errors.js'
import { Report } from '../models/index.js'
import { digest } from '../middleware/auth.js'
export async function chat(g, a, { op, msg, at, by }, now) {
  check(!['wait', 'win'].includes(g.phase), 'Chat unavailable')
  if (op === 'chat') {
    check(typeof msg === 'string' && msg.trim() && msg.length <= 140, 'Enter 1–140 characters')
    check(g.mode !== 'world' || speech.includes(msg), 'Choose a quick message')
    check(!a.sent || now - a.sent >= 650, 'Wait a moment before sending again.', 429)
    a.sent = now
    g.chat = [...g.chat.slice(-29), { by: a.color, text: msg.trim(), at: now }]
  } else {
    const message = g.chat.find((m) => m.by === by && m.at === at && by !== a.color)
    check(message, 'Message unavailable')
    const target = g.p.find((p) => p.color === by)
    if (op === 'report') {
      const key = digest([g.matchkey, a.color, by, at].join('/'))
      await Report.updateOne(
        { _id: key },
        {
          $setOnInsert: {
            match: g.matchkey,
            by: digest(a.playerId || a.id),
            target: digest(target.playerId || target.id || g.matchkey + by),
            message,
          },
        },
        { upsert: true, runValidators: true },
      )
    }
    a.blocked = [...new Set([...(a.blocked || []), by])]
  }
  g.chatVersion = (g.chatVersion ?? 0) + 1
}
