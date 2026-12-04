import { defineCachedFunction } from "hamur/server"
import type { CacheEntry, CacheOptions } from "hamur/server"

const options: CacheOptions<[string]> = { maxAge: 60, swr: false, base: "cache", getKey: (id) => `user:${id}` }

export const user = defineCachedFunction(async (id: string) => ({ id }), options)

const expiresIn = (entry: CacheEntry<{ token: string; expiresIn: number }>) => entry.value.expiresIn
export const token = defineCachedFunction(async () => ({ token: "t", expiresIn: 300 }), {
  maxAge: 60,
  getMaxAge: expiresIn,
})

export const stamped = defineCachedFunction(async () => ({ at: new Date() }), {
  maxAge: 60,
  serialize: (value) => value.at.toISOString(),
  deserialize: (stored) => ({ at: new Date(stored as string) }),
  validate: (entry) => entry.value.at instanceof Date,
  transform: (entry, { status }) => (status === "miss" ? entry.value : { at: new Date(entry.value.at) }),
})

export const tiered = defineCachedFunction(
  async function getTieredUser(id: string) {
    return { id }
  },
  { maxAge: 60, base: ["cache-mem", "cache-redis"], integrity: "users-v2" },
)
