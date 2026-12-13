function causesOf(error) {
  const causes = [error, error.cause]
  for (const server of error.reason?.servers?.values?.() || []) {
    causes.push(server.error, server.error?.cause)
  }
  return causes.filter(Boolean)
}

export function transientConnectionError(error) {
  const causes = causesOf(error)
  if (causes.some(e => [13, 18, 8000].includes(e.code) || /CERT_|CERTIFICATE/.test(e.code || ''))) return false
  return causes.some(e => /ServerSelection|MongoNetwork/.test(e.name) ||
    ['EAI_AGAIN', 'ESERVFAIL', 'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED'].includes(e.code))
}

// Use only fixed messages. Driver errors can contain hosts, URIs or user data.
export function startupHint(error) {
  if (/^(Invalid (PORT|NODE_ENV|ALLOWED_ORIGINS)|Set (FIREBASE_PROJECT_ID|MONGODB_URI)|Configure Firebase|Use Atlas|A replica set is required)/.test(error.message))
    return error.message
  const causes = causesOf(error)
  const has = (...codes) => causes.some(e => codes.includes(e?.code))
  if (has('EADDRINUSE')) return 'PORT is already in use. Check the existing server at /ready before starting another copy.'
  if (has('ENOTFOUND', 'ESERVFAIL', 'EAI_AGAIN', 'ENODATA'))
    return 'MongoDB DNS lookup failed. Check the cluster hostname and network DNS.'
  if (has('ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR'))
    return 'MongoDB TLS alert 80 before authentication. Check the current public IP in Atlas Network Access, cluster status and VPN/firewall.'
  if (causes.some(e => /TLS|SSL|CERTIFICATE|CERT_|UNABLE_TO_VERIFY/.test(e?.code || '')))
    return 'MongoDB TLS verification failed. Check system time, trusted certificates and network inspection.'
  if (has(18, 8000) || causes.some(e => /authentication failed|bad auth/i.test(e?.message || '')))
    return 'MongoDB authentication failed. Check the database user, encoded password and authSource.'
  if (has(13)) return 'MongoDB permission denied. Check database user privileges for the selected database.'
  if (has('ETIMEDOUT') || causes.some(e => e.name === 'MongoNetworkTimeoutError'))
    return 'MongoDB connection timed out. For Atlas check the current public IP in Network Access and outbound TCP 27017.'
  if (has(11000, 85, 86)) return 'MongoDB index conflict. Inspect existing indexes and duplicate values before making changes.'
  if (error.name === 'MongoParseError') return 'Invalid MongoDB URI. Check syntax and password encoding.'
  if (error.name?.includes('ServerSelection') || has('ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET'))
    return 'MongoDB unreachable. Check Atlas IP Access List, cluster status, and outbound network access.'
  return 'Check database, replica set, indexes and port.'
}
