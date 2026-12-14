import { HAMUR_E2196 } from "../../../shared/diagnostics/server/HAMUR_E2196.ts"
import { HAMUR_E2197 } from "../../../shared/diagnostics/server/HAMUR_E2197.ts"
import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2198 } from "../../../shared/diagnostics/server/HAMUR_E2198.ts"
import { HAMUR_E2199 } from "../../../shared/diagnostics/server/HAMUR_E2199.ts"
import { HAMUR_E2200 } from "../../../shared/diagnostics/server/HAMUR_E2200.ts"
import { HAMUR_E2201 } from "../../../shared/diagnostics/server/HAMUR_E2201.ts"
import { HAMUR_E2202 } from "../../../shared/diagnostics/server/HAMUR_E2202.ts"
import { HAMUR_E2203 } from "../../../shared/diagnostics/server/HAMUR_E2203.ts"
import { unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

export interface NetlifyBlobsDriverOptions {
  /** Name of the store. */
  name: string
  /** Use the store of this deploy (`deploy:<deployID>:<name>`), which a new deploy does not see, instead of the site's store `site:<name>`. */
  deployScoped?: boolean
}

/** Where the driver gets the context and how it waits between retries; the tests replace both. */
export interface NetlifyBlobsSources {
  context?: () => string | undefined
  delay?: (ms: number) => Promise<void>
}

interface BlobsContext {
  edgeURL?: string
  uncachedEdgeURL?: string
  apiURL?: string
  token: string
  siteID: string
  deployID?: string
  primaryRegion?: string
}

const bad = () => new DiagnosticError(HAMUR_E2197, {})
const KEY_LIMIT = 600
const NAME_LIMIT = 64
const RETRIES = 5
const RETRY_DELAY = 5000
const MIN_RETRY_DELAY = 1000
const CACHE_CONTROL = "max-age=0, stale-while-revalidate=60"
const SIGNED_URL = "application/json;type=signed-url"
const decoder = new TextDecoder()
const encoder = new TextEncoder()

const text = (value: unknown): value is string => typeof value === "string" && value !== ""

function parseContext(raw: string | undefined): BlobsContext {
  if (!raw) throw new DiagnosticError(HAMUR_E2196, {})
  let parsed: Record<string, unknown> | null
  try {
    const binary = atob(raw)
    parsed = JSON.parse(decoder.decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))))
  } catch {
    throw bad()
  }
  if (!parsed || typeof parsed !== "object" || !text(parsed.token) || !text(parsed.siteID)) throw bad()
  for (const field of ["edgeURL", "uncachedEdgeURL", "apiURL", "deployID", "primaryRegion"]) {
    if (parsed[field] !== undefined && !text(parsed[field])) throw bad()
  }
  return parsed as unknown as BlobsContext
}

/** The global the Netlify runtime sets, else the environment: the order `@netlify/blobs` reads them in. */
function environment(): string | undefined {
  const global = (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext
  if (typeof global === "string" && global) return global
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.NETLIFY_BLOBS_CONTEXT
}

/** A path segment as the client sends it: raw, except what would end the segment or the path. `:` stays. */
const segment = (value: string) => encodeURIComponent(value).replace(/%3A/g, ":")

function validateName(name: string): void {
  if (name.includes("/") || name.includes("%2F")) throw new DiagnosticError(HAMUR_E2198, { name: JSON.stringify(name) })
  const bytes = encoder.encode(name).length
  if (bytes > NAME_LIMIT) throw new DiagnosticError(HAMUR_E2199, { bytes, limit: NAME_LIMIT })
}

function validateKey(key: string): void {
  if (key.startsWith("/") || key.startsWith("%2F")) throw new DiagnosticError(HAMUR_E2200, {})
  const bytes = encoder.encode(key).length
  if (bytes > KEY_LIMIT) throw new DiagnosticError(HAMUR_E2201, { bytes, limit: KEY_LIMIT })
}

/** The wait before a retry, as `@netlify/blobs` computes it: 5 s, or until `X-RateLimit-Reset` (at least 1 s). */
function retryDelay(reset?: string | null): number {
  return reset ? Math.max(Number(reset) * 1000 - Date.now(), MIN_RETRY_DELAY) : RETRY_DELAY
}

/**
 * Netlify Blobs over its HTTP API, following `@netlify/blobs` 11.1.7: one blob per key, stored as `<expires ms or 0>\n<bytes>` (Blobs
 * has no per-item expiry); an expired item reads as absent and stays until a write, `removeItem` or `clear`. The context (the global
 * `netlifyBlobsContext`, else `NETLIFY_BLOBS_CONTEXT`) is read at each call, since Netlify sets it per invocation. Reads go to
 * `uncachedEdgeURL` when the context has it (strong consistency, so a write is read back), writes to `edgeURL`; without `edgeURL`
 * the API is used, with a signed URL for an item.
 */
export function netlifyBlobsDriver(
  options: NetlifyBlobsDriverOptions,
  sources: NetlifyBlobsSources = {},
): StorageDriver {
  if (!options || typeof options.name !== "string" || !options.name)
    throw new DiagnosticError(HAMUR_E2172, { driver: "netlify-blobs", option: 'a "name"' })
  validateName(options.name)
  const context = sources.context ?? environment
  const delay = sources.delay ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const label = (key?: string) => `${options.name}/${key ?? ""}`

  async function send(
    url: string,
    init: RequestInit,
    refresh?: () => Promise<string>,
    attemptsLeft = RETRIES,
  ): Promise<Response> {
    try {
      const response = await fetch(url, init)
      if (
        attemptsLeft > 0 &&
        (response.status === 429 || response.status >= 500 || (refresh && response.status === 403))
      ) {
        await response.body?.cancel()
        await delay(retryDelay(response.headers.get("X-RateLimit-Reset")))
        return send(refresh ? await refresh() : url, init, refresh, attemptsLeft - 1)
      }
      return response
    } catch (error) {
      if (attemptsLeft === 0) throw error
      await delay(retryDelay())
      return send(refresh ? await refresh() : url, init, refresh, attemptsLeft - 1)
    }
  }

  async function request(
    method: string,
    key: string | undefined,
    init: { body?: Uint8Array; query?: Record<string, string> } = {},
  ): Promise<Response> {
    if (key !== undefined) validateKey(key)
    const ctx = parseContext(context())
    let store = `site:${options.name}`
    let region: string | undefined
    if (options.deployScoped) {
      if (!ctx.deployID) throw new DiagnosticError(HAMUR_E2202, { field: "deployID" })
      if (!/^\w{1,24}$/.test(ctx.deployID)) throw new DiagnosticError(HAMUR_E2203, { id: JSON.stringify(ctx.deployID) })
      store = `deploy:${ctx.deployID}:${options.name}`
      if (ctx.edgeURL || ctx.uncachedEdgeURL) {
        if (!ctx.primaryRegion) throw new DiagnosticError(HAMUR_E2202, { field: "primaryRegion" })
        region = ctx.primaryRegion
      } else region = "auto"
    }
    const path = `/${segment(ctx.siteID)}/${segment(store)}${key === undefined ? "" : `/${segment(key)}`}`
    const query = Object.entries(init.query ?? {})
    const write = method === "PUT"
    const headers: Record<string, string> = { authorization: `Bearer ${ctx.token}` }
    if (write) headers["cache-control"] = CACHE_CONTROL
    const body = init.body ? (init.body as Uint8Array<ArrayBuffer>) : undefined

    let response: Response
    if (ctx.edgeURL) {
      const base = !write && method !== "DELETE" && ctx.uncachedEdgeURL ? ctx.uncachedEdgeURL : ctx.edgeURL
      const url = new URL(region ? `/region:${region}${path}` : path, base)
      for (const [name, value] of query) url.searchParams.set(name, value)
      response = await send(url.toString(), { method, headers, body })
    } else {
      const url = new URL(`/api/v1/blobs${path}`, ctx.apiURL ?? "https://api.netlify.com")
      for (const [name, value] of query) url.searchParams.set(name, value)
      if (region) url.searchParams.set("region", region)
      if (key === undefined || method === "DELETE") {
        response = await send(url.toString(), { method, headers: { authorization: headers.authorization! } })
      } else {
        const sign = async (): Promise<string> => {
          const signing = await fetch(url, {
            method,
            headers: { authorization: headers.authorization!, accept: SIGNED_URL },
          })
          if (signing.status !== 200) {
            await signing.body?.cancel()
            throw Object.assign(
              new Error(
                `netlify-blobs ${method} ${label(key)} failed: ${signing.status} ${signing.statusText}`.trimEnd(),
              ),
              { status: signing.status },
            )
          }
          return ((await signing.json()) as { url: string }).url
        }
        response = await send(
          await sign(),
          { method, headers: write ? { "cache-control": CACHE_CONTROL } : {}, body },
          sign,
        )
      }
    }
    if (response.status === 404 && (method === "GET" || method === "DELETE")) {
      await response.body?.cancel()
      return response
    }
    if (!response.ok) {
      await response.body?.cancel()
      throw Object.assign(
        new Error(`netlify-blobs ${method} ${label(key)} failed: ${response.status} ${response.statusText}`.trimEnd()),
        { status: response.status },
      )
    }
    return response
  }

  async function stored(key: string): Promise<Uint8Array | undefined> {
    const response = await request("GET", key)
    return response.status === 404 ? undefined : new Uint8Array(await response.arrayBuffer())
  }

  async function read(key: string): Promise<Uint8Array | undefined> {
    const bytes = await stored(key)
    return bytes && unwrap(bytes, `netlify-blobs:${label(key)}`)
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const keys: string[] = []
    let cursor: string | undefined
    do {
      const response = await request("GET", undefined, {
        query: { ...(prefix ? { prefix } : {}), ...(cursor ? { cursor } : {}) },
      })
      if (response.status === 404) break
      const page = (await response.json()) as { blobs?: Array<{ key: string }>; next_cursor?: string }
      for (const { key } of page.blobs ?? []) if (underPrefix(key, prefix)) keys.push(key)
      cursor = page.next_cursor || undefined
    } while (cursor)
    return keys.sort()
  }

  return namedDriver("netlify-blobs", {
    getItem: read,
    async setItem(key, value, expires) {
      await request("PUT", key, { body: wrap(value, expires) })
    },
    hasItem: async (key) => (await read(key)) !== undefined,
    async removeItem(key) {
      await request("DELETE", key)
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix)) if ((await read(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      for (const key of await keysUnder(prefix)) await request("DELETE", key)
    },
    async getMeta(key) {
      const bytes = await stored(key)
      return bytes && wrappedMeta(bytes, bytes.length, `netlify-blobs:${label(key)}`)
    },
  })
}

export default netlifyBlobsDriver
