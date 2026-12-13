import { identity } from '../lib/identity.js'
import { Revocation } from '../models/index.js'
import { check } from '../utils/errors.js'
import { createHash } from 'node:crypto'
export const digest = (value) => createHash('sha256').update(value).digest('hex')
export async function authenticate(authorization) {
  check(
    !authorization || (typeof authorization === 'string' && authorization.length <= 6000),
    'Invalid authorization',
    401,
  )
  const actor = await identity(
    new Request('http://localhost', { headers: authorization ? { authorization } : {} }),
    process.env,
  )
  check(actor, 'Sign in again', 401)
  if (actor.uid) {
    const revoked = await Revocation.findById(digest(actor.uid)).select('at -_id').lean()
    check(!revoked || actor.authTime * 1000 > +revoked.at, 'Sign in again', 401)
  }
  return actor
}
