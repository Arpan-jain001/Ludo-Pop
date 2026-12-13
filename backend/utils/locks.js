export class Locks {
  pending = new Map()
  async run(key, fn) {
    const previous = this.pending.get(key)
    const next = (previous || Promise.resolve()).then(fn, fn)
    this.pending.set(key, next)
    try {
      return await next
    } finally {
      if (this.pending.get(key) === next) this.pending.delete(key)
    }
  }
  async drain() {
    while (this.pending.size) await Promise.allSettled([...this.pending.values()])
  }
}
