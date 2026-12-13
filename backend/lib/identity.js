import { createRemoteJWKSet, jwtVerify } from 'jose'
const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)
export function config(env) {
  const c = {
    projectId: env.FIREBASE_PROJECT_ID,
    apiKey: env.FIREBASE_API_KEY,
    authDomain: env.FIREBASE_AUTH_DOMAIN,
    appId: env.FIREBASE_APP_ID,
  }
  return Object.values(c).every(Boolean) ? c : null
}
export async function identity(req, env, keyset = keys) {
  const auth = req.headers.get('authorization')
  if (auth?.startsWith('Bearer ')) {
    const project = env.FIREBASE_PROJECT_ID
    if (!project) return null
    try {
      const { payload: p } = await jwtVerify(auth.slice(7), keyset, {
        issuer: 'https://securetoken.google.com/' + project,
        audience: project,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp', 'iat', 'auth_time'],
      })
      const now = Date.now() / 1000
      if (
        typeof p.sub !== 'string' ||
        !Number.isFinite(p.auth_time) ||
        !Number.isFinite(p.iat) ||
        !p.sub ||
        p.sub.length > 128 ||
        p.iat > now + 30 ||
        p.auth_time > now + 30 ||
        p.firebase?.sign_in_provider !== 'google.com' ||
        p.email_verified !== true
      )
        return null
      return {
        uid: 'firebase:' + p.sub,
        email: p.email,
        provider: 'Google',
        authTime: p.auth_time,
        photo:
          typeof p.picture === 'string' && p.picture.startsWith('https://')
            ? p.picture.slice(0, 2048)
            : undefined,
      }
    } catch {
      return null
    }
  }
  if (auth) return null
  return { uid: null, email: '', provider: 'Guest' }
}
