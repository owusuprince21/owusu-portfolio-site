/**
 * Sliding window limiter held in memory. It suits a single long running server, such as the
 * Docker deployment. Counts reset on restart and are not shared between instances.
 */

type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number }

type RateLimiterOptions = { limit: number; windowMs: number; maxKeys?: number }

export function createRateLimiter({ limit, windowMs, maxKeys = 5000 }: RateLimiterOptions) {
  const hits = new Map<string, number[]>()

  const prune = (now: number) => {
    for (const [key, times] of hits) {
      if (times[times.length - 1] <= now - windowMs) hits.delete(key)
    }
    // Bound memory even when every key is recent: drop the oldest entries first.
    for (const key of hits.keys()) {
      if (hits.size < maxKeys) break
      hits.delete(key)
    }
  }

  return function check(key: string, now = Date.now()): RateLimitResult {
    const recent = (hits.get(key) ?? []).filter((time) => time > now - windowMs)

    if (recent.length >= limit) {
      hits.set(key, recent)
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000)),
      }
    }

    if (!hits.has(key) && hits.size >= maxKeys) prune(now)
    recent.push(now)
    hits.set(key, recent)
    return { allowed: true }
  }
}

/**
 * Visitor address as reported by the reverse proxy. The last X-Forwarded-For entry is the one our
 * own proxy added; earlier entries can be forged by the visitor. Behind another proxy such as
 * Cloudflare, set CLIENT_IP_HEADER to the header it controls, for example cf-connecting-ip.
 */
export function getClientIp(headers: Headers): string {
  const custom = process.env.CLIENT_IP_HEADER
  const value = custom ? headers.get(custom) : headers.get('x-forwarded-for')
  return value?.split(',').pop()?.trim() || 'unknown'
}
