import { cleanCollection } from "../clean.ts"
import { MAX_ICONS, NAME_PATTERN } from "../name.ts"
import { resolveIcon, type IconData } from "../render.ts"
import type { IconifyIcon, IconifyJSON } from "../types.ts"

export { MAX_ICONS }

const PATH_MARK = "/_hamur/icons/"
const FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/
const HEADERS = { "content-type": "application/json", "x-content-type-options": "nosniff" }

export interface IconEndpointFallback {
  iconifyApiEndpoint: string
  fetchTimeout: number
  fetch?: typeof fetch
  warn?: (message: string) => void
  /** Icons kept from upstream answers, hits and misses; default 1000. */
  cacheSize?: number
  /** Milliseconds an upstream answer is kept; default one hour. */
  cacheTtl?: number
  /** Outgoing requests at once; above it the bundle's icons are answered alone. Default 4. */
  maxConcurrent?: number
  now?: () => number
}

export interface IconEndpointEnvironment {
  /** `hamur dev` answers `cache-control: no-cache`. */
  dev: boolean
  collection(prefix: string): IconifyJSON | undefined
  /** Set when `icon.fallbackToApi` is on. */
  fallback?: IconEndpointFallback
}

const shown = (text: string): string => (text.length > 64 ? `${text.slice(0, 64)}…` : text)
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function fail(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), { status, headers: HEADERS })
}

const iconOf = (data: IconData): IconifyIcon => ({
  body: data.body,
  width: data.width,
  height: data.height,
  ...(data.left ? { left: data.left } : {}),
  ...(data.top ? { top: data.top } : {}),
})

async function etag(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return `"${Array.from(digest.subarray(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("")}"`
}

class TimedOut extends Error {}

const MAX_UPSTREAM_BYTES = 1024 * 1024
async function readLimited(response: Response, signal: AbortSignal): Promise<string | undefined> {
  const length = Number(response.headers.get("content-length"))
  if (Number.isFinite(length) && length > MAX_UPSTREAM_BYTES) return undefined
  if (!response.body) return undefined
  const reader = response.body.getReader()
  signal.addEventListener("abort", () => void reader.cancel().catch(() => {}), { once: true })
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_UPSTREAM_BYTES) {
      await reader.cancel().catch(() => {})
      return undefined
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.length
  }
  return new TextDecoder().decode(bytes)
}

/** `undefined` is a failed ask: an error status, a body that is not JSON of the right size and type, or a network error. */
async function askApi(
  fallback: IconEndpointFallback,
  prefix: string,
  names: string[],
): Promise<IconifyJSON | undefined> {
  const url = new URL(`${fallback.iconifyApiEndpoint.replace(/\/+$/, "")}/${prefix}.json`)
  url.searchParams.set("icons", names.join(","))
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new TimedOut())
    }, fallback.fetchTimeout)
  })
  const ask = async (): Promise<IconifyJSON | undefined> => {
    const response = await (fallback.fetch ?? fetch)(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    })
    if (!response.ok || !/\bjson\b/i.test(response.headers.get("content-type") ?? "")) return undefined
    const text = await readLimited(response, controller.signal)
    if (text === undefined) return undefined
    const body: unknown = JSON.parse(text)
    return isObject(body) && isObject(body.icons) ? cleanCollection(prefix, body) : undefined
  }
  try {
    return await Promise.race([ask(), timeout])
  } catch (error) {
    if (error instanceof TimedOut) throw error
    fallback.warn?.(
      `[icon] the Iconify API did not answer for ${prefix}: ${error instanceof Error ? error.message : String(error)}`,
    )
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

type Upstream = { icons: Record<string, IconifyIcon | null> } | undefined

/**
 * `GET /_hamur/icons/<prefix>.json?icons=a,b` in the Iconify API's shape. The prefix and every name are checked against
 * `NAME_PATTERN` before they are looked up or put in an outgoing URL; the endpoint reads no file the request names.
 */
export function createIconEndpoint(env: IconEndpointEnvironment): (request: Request) => Promise<Response> {
  const fallback = env.fallback
  const now = fallback?.now ?? Date.now
  const known = new Map<string, { icon: IconifyIcon | null; at: number }>()
  const inflight = new Map<string, Promise<Upstream>>()
  let active = 0

  const remember = (key: string, icon: IconifyIcon | null) => {
    known.delete(key)
    known.set(key, { icon, at: now() })
    while (known.size > (fallback?.cacheSize ?? 1000)) known.delete(known.keys().next().value!)
  }

  /** Icons of `names` from the cache and the Iconify API; `undefined` is a failed ask (nothing is kept). */
  async function upstream(prefix: string, names: string[]): Promise<Upstream> {
    const icons: Record<string, IconifyIcon | null> = {}
    const unknown: string[] = []
    for (const name of names) {
      const entry = known.get(`${prefix}:${name}`)
      if (entry && now() - entry.at < (fallback!.cacheTtl ?? 3_600_000)) icons[name] = entry.icon
      else unknown.push(name)
    }
    if (unknown.length === 0) return { icons }
    const key = `${prefix}?${[...unknown].sort().join(",")}`
    let pending = inflight.get(key)
    if (!pending) {
      if (active >= (fallback!.maxConcurrent ?? 4)) return undefined
      active++
      pending = askApi(fallback!, prefix, unknown)
        .then((remote): Upstream => {
          if (!remote) return undefined
          const fresh: Record<string, IconifyIcon | null> = {}
          for (const name of unknown) {
            const data = resolveIcon(remote, name)
            fresh[name] = data ? iconOf(data) : null
            remember(`${prefix}:${name}`, fresh[name])
          }
          return { icons: fresh }
        })
        .finally(() => {
          active--
          inflight.delete(key)
        })
      inflight.set(key, pending)
    }
    const fresh = await pending
    return fresh && { icons: { ...icons, ...fresh.icons } }
  }

  return async (request) => {
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(JSON.stringify({ error: "method not allowed" }), {
        status: 405,
        headers: { ...HEADERS, allow: "GET, HEAD" },
      })
    const url = new URL(request.url)
    const at = url.pathname.indexOf(PATH_MARK)
    const file = at === -1 ? "" : url.pathname.slice(at + PATH_MARK.length)
    const prefix = FILE.exec(file)?.[1]
    if (!prefix) return fail(404, `collection ${shown(file.replace(/\.json$/, ""))} not found`)

    const raw = url.searchParams.get("icons")
    if (!raw) return fail(400, "icons query is required")
    const listed = raw.split(",")
    if (listed.length > MAX_ICONS) return fail(400, `icons lists ${listed.length} names; at most ${MAX_ICONS}`)
    for (const name of listed)
      if (!NAME_PATTERN.test(name))
        return fail(400, `icon name ${JSON.stringify(shown(name))} must match ${NAME_PATTERN}`)
    const asked = [...new Set(listed)]

    const collection = env.collection(prefix)
    const found: Record<string, IconifyIcon> = {}
    let missing: string[] = []
    for (const name of asked) {
      const data = collection && resolveIcon(collection, name)
      if (data) found[name] = iconOf(data)
      else missing.push(name)
    }

    let answered = true
    let remote: Upstream
    if (missing.length > 0 && fallback) {
      try {
        remote = await upstream(prefix, missing)
      } catch (error) {
        if (error instanceof TimedOut) return fail(504, `iconify api timed out after ${fallback.fetchTimeout} ms`)
        throw error
      }
      answered = remote !== undefined
      if (remote) {
        const stillMissing: string[] = []
        for (const name of missing) {
          const icon = remote.icons[name]
          if (icon) found[name] = icon
          else stillMissing.push(name)
        }
        missing = stillMissing
      }
    }

    if (Object.keys(found).length === 0) {
      if (!collection && !remote) return fail(404, `collection ${prefix} not found`)
      return fail(
        404,
        missing.length === 1
          ? `icon ${prefix}:${missing[0]} not found`
          : `icons ${missing.map((name) => `${prefix}:${name}`).join(", ")} not found`,
      )
    }

    const text = JSON.stringify({ prefix, icons: found, ...(missing.length > 0 ? { not_found: missing } : {}) })
    const tag = await etag(text)
    const headers = {
      ...HEADERS,
      "cache-control": !answered ? "no-store" : env.dev ? "no-cache" : "public, max-age=604800",
      etag: tag,
    }
    if (request.headers.get("if-none-match") === tag) return new Response(null, { status: 304, headers })
    return new Response(request.method === "HEAD" ? null : text, { status: 200, headers })
  }
}
