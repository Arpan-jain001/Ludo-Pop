export function guard(settings) {
  const clients = new Map()
  const timer = setInterval(() => {
    for (const [key, b] of clients) if (b.until < Date.now()) clients.delete(key)
  }, 30000).unref()
  function allow(req) {
    const origin = req.headers.origin
    if (
      origin &&
      !settings.origins.includes(origin) &&
      (settings.production ||
        settings.origins.length ||
        (origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host))
    )
      return false
    if (settings.production && !req.socket.encrypted && req.headers['x-forwarded-proto'] !== 'https')
      return false
    return true
  }
  function limit(req) {
    const ip = settings.production
      ? req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress
      : req.socket.remoteAddress
    const now = Date.now()
    let bucket = clients.get(ip)
    if (!bucket || bucket.until <= now) {
      bucket = { count: 0, until: now + 10000 }
      clients.set(ip, bucket)
    }
    return ++bucket.count <= 240
  }
  return { allow, limit, stop: () => clearInterval(timer) }
}
