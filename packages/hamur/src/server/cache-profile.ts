/** A named lifetime; `clientMaxAge` adds `max-age` to the `Cache-Control` of a rule's answer. */
export interface CacheProfile {
  maxAge: number
  staleMaxAge?: number
  clientMaxAge?: number
}

export const BUILTIN_CACHE_PROFILES: Record<string, CacheProfile> = {
  seconds: { maxAge: 1, staleMaxAge: 59 },
  minutes: { maxAge: 60, staleMaxAge: 3540 },
  hours: { maxAge: 3600, staleMaxAge: 82800 },
  days: { maxAge: 86400, staleMaxAge: 518400 },
  weeks: { maxAge: 604800, staleMaxAge: 1987200 },
  max: { maxAge: 2592000, staleMaxAge: 28944000 },
}

/** The names a `server.cache.profiles` key may take. */
export const PROFILE_NAME = /^[a-z][a-z0-9-]*$/
