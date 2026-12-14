import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2173 } from "../../../shared/diagnostics/server/HAMUR_E2173.ts"
import { HAMUR_E2174 } from "../../../shared/diagnostics/server/HAMUR_E2174.ts"
import { once } from "../../in-flight.ts"
import { unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"

/** The part of a Workers `Cache` the driver uses. */
export interface WorkersCache {
  match(url: string): Promise<Response | undefined>
  put(url: string, response: Response): Promise<void>
  delete(url: string): Promise<boolean>
}

export interface CloudflareCacheDriverOptions {
  /** Name for `caches.open(name)`; without it `caches.default`. */
  name?: string
}

const ORIGIN = "https://hamur.cache/"
/** The Cache API keeps a response only with a `cache-control` lifetime; an item without a `ttl` gets a year. */
const FOREVER_SECONDS = 31_536_000

async function openCache(name: string | undefined): Promise<WorkersCache> {
  const caches = (
    globalThis as unknown as { caches?: { default: WorkersCache; open(name: string): Promise<WorkersCache> } }
  ).caches
  if (!caches || typeof caches.open !== "function")
    throw new DiagnosticError(HAMUR_E2174, { driver: "cloudflare-cache", missing: "caches" })
  return name === undefined ? caches.default : caches.open(name)
}

/**
 * The Workers Cache API: one response per key at `https://hamur.cache/<encoded key>`, body `<expires ms or 0>\n<bytes>` with a
 * `cache-control: max-age` for the item's lifetime. The cache is per data center, not shared between regions, and the Cache
 * API works only on a custom domain, not on `workers.dev`. Keys cannot be listed: `getKeys` and `clear` throw.
 */
export function cloudflareCacheDriver(
  options: CloudflareCacheDriverOptions = {},
  open: (name: string | undefined) => Promise<WorkersCache> = openCache,
): StorageDriver {
  if (options.name !== undefined && (typeof options.name !== "string" || !options.name))
    throw new DiagnosticError(HAMUR_E2173, { driver: "cloudflare-cache", option: '"name"', kind: "a non-empty string" })
  const cache = once(() => open(options.name))
  const url = (key: string) => `${ORIGIN}${encodeURIComponent(key)}`
  const cannotList = (): Promise<never> => Promise.reject(new TypeError("cloudflare-cache cannot list keys"))

  async function read(key: string): Promise<Uint8Array | undefined> {
    const response = await (await cache()).match(url(key))
    if (!response) return undefined
    return unwrap(new Uint8Array(await response.arrayBuffer()), `cache:${key}`)
  }

  return namedDriver("cloudflare-cache", {
    getItem: read,
    async setItem(key, value, expires) {
      const seconds = expires === undefined ? FOREVER_SECONDS : Math.max(1, Math.ceil((expires - Date.now()) / 1000))
      await (
        await cache()
      ).put(
        url(key),
        new Response(wrap(value, expires) as Uint8Array<ArrayBuffer>, {
          headers: { "cache-control": `public, max-age=${seconds}` },
        }),
      )
    },
    hasItem: async (key) => (await read(key)) !== undefined,
    async removeItem(key) {
      await (await cache()).delete(url(key))
    },
    getKeys: cannotList,
    clear: cannotList,
    async getMeta(key) {
      const response = await (await cache()).match(url(key))
      if (!response) return undefined
      const bytes = new Uint8Array(await response.arrayBuffer())
      return wrappedMeta(bytes, bytes.length, `cache:${key}`)
    },
  })
}

export default cloudflareCacheDriver
