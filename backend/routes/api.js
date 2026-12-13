import { account } from '../controllers/account.js'
import { authenticate } from '../middleware/auth.js'
import { check } from '../utils/errors.js'
import { parse } from '../validators/play.js'
import { ready, ping } from '../config/database.js'
export async function route(rooms, url, method, raw, authorization) {
  const { pathname, searchParams } = new URL(url, 'http://localhost')
  if (pathname === '/health') return { ok: true }
  check(ready(), 'Database offline', 503)
  if (pathname === '/ready') {
    check(await ping(), 'Database offline', 503)
    return { ok: true }
  }
  const body = method === 'POST' ? parse(raw) : null
  const actor = await authenticate(authorization)
  if (pathname === '/api/account' && ['GET', 'POST'].includes(method))
    return account(actor, searchParams, body, authorization)
  if (pathname === '/api/play' && body) return rooms.play(body, actor)
  check(false, 'Unknown route', 404)
}
