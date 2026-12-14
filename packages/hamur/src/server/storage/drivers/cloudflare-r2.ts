import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2177 } from "../../../shared/diagnostics/server/HAMUR_E2177.ts"
import { once } from "../../in-flight.ts"
import { workersEnv } from "../cloudflare.ts"
import { unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

/** The part of an R2 bucket binding the driver uses. */
export interface R2Bucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>
  put(key: string, value: ArrayBuffer | ArrayBufferView): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
  list(options?: {
    prefix?: string
    cursor?: string
  }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>
}

export interface CloudflareR2DriverOptions {
  /** Name of the R2 bucket binding in `env` (wrangler `r2_buckets[].binding`). */
  binding: string
  /** Prefix of every object key of the mount (default none). */
  base?: string
}

/** R2 deletes at most 1000 keys in one call. */
const DELETE_BATCH = 1000

/**
 * An R2 bucket through `env.<binding>` (read from `cloudflare:workers` at first use): one object per key at
 * `<base><key>`, stored as `<expires ms or 0>\n<bytes>` (R2 has no per-object expiry); an expired object reads as absent and
 * stays until a write, `removeItem`, `clear` or a bucket lifecycle rule removes it.
 */
export function cloudflareR2Driver(
  options: CloudflareR2DriverOptions,
  env: () => Promise<Record<string, unknown>> = () => workersEnv("cloudflare-r2"),
): StorageDriver {
  if (!options || typeof options.binding !== "string" || !options.binding)
    throw new DiagnosticError(HAMUR_E2172, { driver: "cloudflare-r2", option: 'a "binding"' })
  const base = options.base ?? ""
  const bucket = once(async () => {
    const found = (await env())[options.binding] as R2Bucket | undefined
    if (!found || typeof found.get !== "function" || typeof found.list !== "function") {
      throw new DiagnosticError(HAMUR_E2177, {
        driver: "cloudflare-r2",
        kind: "R2",
        binding: options.binding,
        hint: ' (the "binding" option; declare it in r2_buckets of the wrangler config)',
      })
    }
    return found
  })
  const full = (key: string) => `${base}${key}`

  async function read(key: string): Promise<Uint8Array | undefined> {
    const object = await (await bucket()).get(full(key))
    if (object === null) return undefined
    return unwrap(new Uint8Array(await object.arrayBuffer()), `r2:${full(key)}`)
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const keys: string[] = []
    let cursor: string | undefined
    do {
      const page = await (await bucket()).list({ prefix: full(prefix), ...(cursor ? { cursor } : {}) })
      for (const { key } of page.objects) {
        const own = key.slice(base.length)
        if (underPrefix(own, prefix)) keys.push(own)
      }
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    return keys.sort()
  }

  return namedDriver("cloudflare-r2", {
    getItem: read,
    async setItem(key, value, expires) {
      await (await bucket()).put(full(key), wrap(value, expires))
    },
    hasItem: async (key) => (await read(key)) !== undefined,
    async removeItem(key) {
      await (await bucket()).delete(full(key))
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix)) if ((await read(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      const keys = (await keysUnder(prefix)).map(full)
      for (let at = 0; at < keys.length; at += DELETE_BATCH)
        await (await bucket()).delete(keys.slice(at, at + DELETE_BATCH))
    },
    async getMeta(key) {
      const object = await (await bucket()).get(full(key))
      if (object === null) return undefined
      const bytes = new Uint8Array(await object.arrayBuffer())
      return wrappedMeta(bytes, bytes.length, `r2:${full(key)}`)
    },
  })
}

export default cloudflareR2Driver
