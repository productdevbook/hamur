import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2203 } from "../../../shared/diagnostics/server/HAMUR_E2203.ts"
import { unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"

/** The part of the Vercel Runtime Cache the driver uses; it holds JSON values. */
export interface RuntimeCache {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown, options?: { ttl?: number; name?: string }): Promise<void>
  delete(key: string): Promise<void>
}

/** The cache of the current request's context, which Vercel keeps under the `@vercel/request-context` symbol (no import). */
function requestCache(): RuntimeCache | undefined {
  const context = (globalThis as Record<symbol, { get?: () => { cache?: RuntimeCache } | undefined } | undefined>)[
    Symbol.for("@vercel/request-context")
  ]
  return context?.get?.()?.cache
}

/** `hamur$<sha-256 hex>`: the shape of the `namespace$hash` keys `getCache()` sends (path-safe for any storage key), with a hash that does not collide where the SDK's 32-bit one can. */
async function cacheKey(key: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)))
  return `hamur$${Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

const toBase64 = (bytes: Uint8Array) => {
  let text = ""
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(text)
}
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))

/**
 * The Vercel Runtime Cache of the function's region: one entry per key at `hamur$<sha-256 of the key>` (the readable key goes as
 * the entry's `name`), holding the base64 of
 * `<expires ms or 0>\n<bytes>` (the cache stores JSON) with the cache's own `ttl` in seconds for the item's lifetime. Vercel
 * may evict an entry sooner, and keys cannot be listed: `getKeys` and `clear` throw. Outside a Vercel Function every call
 * throws `vercel-runtime-cache runs only on Vercel Functions`.
 */
export function vercelRuntimeCacheDriver(
  _options: Record<string, never> = {},
  cacheOf: () => RuntimeCache | undefined = requestCache,
): StorageDriver {
  const cache = () => {
    const found = cacheOf()
    if (!found || typeof found.get !== "function") throw new DiagnosticError(HAMUR_E2203, {})
    return found
  }
  const cannotList = (): Promise<never> => Promise.reject(new TypeError("vercel-runtime-cache cannot list keys"))

  async function read(key: string): Promise<Uint8Array | undefined> {
    const stored = await cache().get(await cacheKey(key))
    return typeof stored === "string" ? fromBase64(stored) : undefined
  }

  return namedDriver("vercel-runtime-cache", {
    async getItem(key) {
      const bytes = await read(key)
      return bytes && unwrap(bytes, `vercel-runtime-cache:${key}`)
    },
    async setItem(key, value, expires) {
      const ttl = expires === undefined ? undefined : Math.max(1, Math.ceil((expires - Date.now()) / 1000))
      await cache().set(await cacheKey(key), toBase64(wrap(value, expires)), {
        name: key,
        ...(ttl === undefined ? {} : { ttl }),
      })
    },
    async hasItem(key) {
      const bytes = await read(key)
      return bytes !== undefined && unwrap(bytes, `vercel-runtime-cache:${key}`) !== undefined
    },
    async removeItem(key) {
      await cache().delete(await cacheKey(key))
    },
    getKeys: cannotList,
    clear: cannotList,
    async getMeta(key) {
      const bytes = await read(key)
      return bytes && wrappedMeta(bytes, bytes.length, `vercel-runtime-cache:${key}`)
    },
  })
}

export default vercelRuntimeCacheDriver
