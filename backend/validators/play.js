import { check } from '../utils/errors.js'
export function parse(raw) {
  check(typeof raw === 'string' && Buffer.byteLength(raw) <= 4096, 'Request too large', 413)
  let body
  try {
    body = JSON.parse(raw)
  } catch {}
  check(body && typeof body === 'object' && !Array.isArray(body), 'Invalid JSON')
  return body
}
export function validate(body) {
  const { id, op, n, room, seq, i, kind, color, skin } = body
  check(
    ['poll', 'world', 'create', 'join', 'chat', 'leave', 'roll', 'move', 'report', 'block'].includes(op),
    'Unknown action',
  )
  check(typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id), 'Invalid session')
  if (['create', 'world'].includes(op)) check([2, 3, 4].includes(n), 'Choose 2–4 players')
  else check(typeof room === 'string' && /^[A-Z2-9]{6}$/.test(room), 'Check your room code')
  if (kind !== undefined) check(['snake', 'ludo'].includes(kind), 'Invalid game')
  for (const v of [skin, color]) if (v !== undefined) check([0, 1, 2, 3].includes(v), 'Invalid token')
  if (['roll', 'move'].includes(op)) check(Number.isSafeInteger(seq) && seq >= 0, 'Missing turn')
  if (op === 'move') check([0, 1, 2, 3].includes(i), 'Invalid token')
  if (body.actionId !== undefined)
    check(typeof body.actionId === 'string' && /^[a-f0-9-]{36}$/.test(body.actionId), 'Invalid action ID')
}
