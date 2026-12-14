import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2177 } from "../../../shared/diagnostics/server/HAMUR_E2177.ts"
import { once } from "../../in-flight.ts"
import { workersEnv } from "../cloudflare.ts"
import { unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

/** The part of a Workers KV namespace binding the driver uses. */
export interface KVNamespace {
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>
  put(key: string, value: ArrayBuffer | ArrayBufferView, options?: { expiration?: number }): Promise<void>
  delete(key: string): Promise<void>
  list(options?: {
    prefix?: string
    cursor?: string
  }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>
}

export interface CloudflareKvDriverOptions {
  /** Name of the KV namespace binding in `env` (wrangler `kv_namespaces[].binding`). */
  binding: string
  /** Prefix of every KV key of the mount (default none). */
  base?: string
}

/** KV rejects an `expiration` less than 60 seconds ahead; a shorter item is kept 60 s and ends by its stored time when read. */
const KV_MIN_TTL_MS = 60_000

/**
 * Workers KV through `env.<binding>` (read from `cloudflare:workers` at first use): one value per key at
 * `<base><key>`, stored as `<expires ms or 0>\n<bytes>`, with KV's own `expiration` set to the item's expiry, at least 60 s ahead.
 */
export function cloudflareKvDriver(
  options: CloudflareKvDriverOptions,
  env: () => Promise<Record<string, unknown>> = () => workersEnv("cloudflare-kv"),
): StorageDriver {
  if (!options || typeof options.binding !== "string" || !options.binding)
    throw new DiagnosticError(HAMUR_E2172, { driver: "cloudflare-kv", option: 'a "binding"' })
  const base = options.base ?? ""
  const kv = once(async () => {
    const found = (await env())[options.binding] as KVNamespace | undefined
    if (!found || typeof found.get !== "function")
      throw new DiagnosticError(HAMUR_E2177, {
        driver: "cloudflare-kv",
        kind: "KV",
        binding: options.binding,
        hint: "",
      })
    return found
  })
  const full = (key: string) => `${base}${key}`

  async function read(key: string): Promise<Uint8Array | undefined> {
    const stored = await (await kv()).get(full(key), "arrayBuffer")
    if (stored === null) return undefined
    return unwrap(new Uint8Array(stored), `kv:${full(key)}`)
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const keys: string[] = []
    let cursor: string | undefined
    do {
      const page = await (await kv()).list({ prefix: full(prefix), ...(cursor ? { cursor } : {}) })
      for (const { name } of page.keys) {
        const own = name.slice(base.length)
        if (underPrefix(own, prefix)) keys.push(own)
      }
      cursor = page.list_complete ? undefined : page.cursor
    } while (cursor)
    return keys.sort()
  }

  return namedDriver("cloudflare-kv", {
    getItem: read,
    async setItem(key, value, expires) {
      const expiration =
        expires === undefined ? undefined : Math.ceil(Math.max(expires, Date.now() + KV_MIN_TTL_MS) / 1000)
      await (await kv()).put(full(key), wrap(value, expires), expiration === undefined ? undefined : { expiration })
    },
    hasItem: async (key) => (await read(key)) !== undefined,
    async removeItem(key) {
      await (await kv()).delete(full(key))
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix)) if ((await read(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      for (const key of await keysUnder(prefix)) await (await kv()).delete(full(key))
    },
    async getMeta(key) {
      const stored = await (await kv()).get(full(key), "arrayBuffer")
      if (stored === null) return undefined
      const bytes = new Uint8Array(stored)
      return wrappedMeta(bytes, bytes.length, `kv:${full(key)}`)
    },
  })
}

export default cloudflareKvDriver
