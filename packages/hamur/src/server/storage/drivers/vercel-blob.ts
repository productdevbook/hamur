import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2192 } from "../../../shared/diagnostics/server/HAMUR_E2192.ts"
import { HAMUR_E2193 } from "../../../shared/diagnostics/server/HAMUR_E2193.ts"
import { HEADER_MAX, unwrap, wrap, wrappedMeta } from "../envelope.ts"
import { namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

export interface VercelBlobDriverOptions {
  /** Prefix of every blob pathname of the mount, e.g. `cache/` (default none). */
  base?: string
}

/** Where the driver talks to and how it retries; the tests point it at a fake. */
export interface VercelBlobConnection {
  /** `BLOB_READ_WRITE_TOKEN` when not given. */
  token?: string
  /** The REST API (default `https://vercel.com/api/blob`). */
  api?: string
  /** The origin a blob is read from, for the store id in the token (default `https://<store>.private.blob.vercel-storage.com`). */
  content?: (storeId: string) => string
  /** Retries after the first attempt (default `VERCEL_BLOB_RETRIES` or 10, as `@vercel/blob`). */
  retries?: number
  /** Milliseconds before retry `n`, counted from 1 (default `1000 * 2 ** (n - 1)`, the `async-retry` defaults `@vercel/blob` uses). */
  delay?: (retry: number) => number
}

const API = "https://vercel.com/api/blob"
const API_VERSION = "13"
const LIST_PAGE = 1000
const DELETE_BATCH = 1000
const RETRY_CODES = new Set(["unknown_error", "service_unavailable", "internal_server_error"])

function tokenFrom(connection: VercelBlobConnection): { token: string; storeId: string } {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const token = connection.token ?? env.BLOB_READ_WRITE_TOKEN
  if (!token)
    throw new DiagnosticError(HAMUR_E2172, {
      driver: "vercel-blob",
      option: "BLOB_READ_WRITE_TOKEN in the environment (runs on Vercel)",
    })
  const storeId = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(token)?.[1]
  if (!storeId) throw new DiagnosticError(HAMUR_E2192, {})
  return { token, storeId }
}

function retriesFrom(connection: VercelBlobConnection): number {
  if (connection.retries !== undefined) return connection.retries
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const parsed = Number.parseInt(env.VERCEL_BLOB_RETRIES ?? "10", 10)
  return Number.isNaN(parsed) ? 10 : parsed
}

/**
 * One private blob per key at `<base><key>`, stored as `<expires ms or 0>\n<bytes>` (Blob has no per-blob expiry): an expired
 * blob reads as absent and stays until a write, `removeItem` or `clear`. The REST API of `@vercel/blob` over `fetch`, with
 * `BLOB_READ_WRITE_TOKEN`; the token's store id gives the origin a blob is read from. Blobs are private and read with
 * `?cache=0`, so a read sees the last write; a public blob is served from a CDN cache that cannot be bypassed.
 */
export function vercelBlobDriver(
  options: VercelBlobDriverOptions = {},
  connection: VercelBlobConnection = {},
): StorageDriver {
  if ((options as { access?: unknown }).access !== undefined) {
    throw new DiagnosticError(HAMUR_E2193, {})
  }
  const { base = "" } = options
  const api = connection.api ?? API
  const contentRoot =
    connection.content ?? ((storeId) => `https://${storeId.toLowerCase()}.private.blob.vercel-storage.com`)
  const delay = connection.delay ?? ((retry) => 1000 * 2 ** (retry - 1))
  const full = (key: string) => `${base}${key}`
  const credentials = () => tokenFrom(connection)

  const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

  async function errorOf(what: string, response: Response): Promise<Error & { code: string; status: number }> {
    let code = "unknown_error"
    let reason = response.statusText
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } }
      if (body.error) {
        code = body.error.code ?? code
        reason = `${code}${body.error.message ? `: ${body.error.message}` : ""}`
      }
    } catch {}
    return Object.assign(new Error(`Vercel Blob ${what} failed: ${response.status} ${reason}`), {
      code,
      status: response.status,
    })
  }

  /** The API call with the retries of `@vercel/blob`: a failed request or an `unknown_error`, `service_unavailable` or `internal_server_error` answer is tried again; `tolerate` is a status handed back instead of thrown. */
  async function call(
    what: string,
    path: string,
    init: RequestInit & { query?: Record<string, string> } = {},
    tolerate?: number,
  ): Promise<Response> {
    const { token, storeId } = credentials()
    const { query, headers, ...rest } = init
    const url = new URL(`${api}${path}`)
    for (const [name, value] of Object.entries(query ?? {})) url.searchParams.set(name, value)
    const requestId = crypto.randomUUID()
    const retries = retriesFrom(connection)
    for (let attempt = 0; ; attempt++) {
      let response: Response
      try {
        response = await fetch(url, {
          ...rest,
          headers: {
            "x-api-blob-request-id": requestId,
            "x-vercel-blob-store-id": storeId,
            "x-api-blob-request-attempt": String(attempt),
            "x-api-version": API_VERSION,
            authorization: `Bearer ${token}`,
            ...(headers as Record<string, string> | undefined),
          },
        })
      } catch (error) {
        if ((error as { name?: string })?.name === "AbortError" || attempt >= retries) throw error
        await wait(delay(attempt + 1))
        continue
      }
      if (response.ok || response.status === tolerate) return response
      const error = await errorOf(what, response)
      if (!RETRY_CODES.has(error.code) || attempt >= retries) throw error
      await wait(delay(attempt + 1))
    }
  }

  function read(pathname: string, headers?: Record<string, string>): Promise<Response> {
    const path = pathname.split("/").map(encodeURIComponent).join("/")
    return fetch(`${contentRoot(credentials().storeId)}/${path}?cache=0`, {
      headers: { authorization: `Bearer ${credentials().token}`, ...headers },
    })
  }

  async function get(pathname: string): Promise<Uint8Array | undefined> {
    const response = await read(pathname)
    if (response.status === 404) {
      await response.body?.cancel()
      return undefined
    }
    if (!response.ok) throw await errorOf(`GET ${pathname}`, response)
    return new Uint8Array(await response.arrayBuffer())
  }

  async function live(key: string): Promise<Uint8Array | undefined> {
    const bytes = await get(full(key))
    return bytes === undefined ? undefined : unwrap(bytes, `vercel-blob:${full(key)}`)
  }

  async function blobsUnder(prefix: string): Promise<Array<{ key: string; url: string }>> {
    const blobs: Array<{ key: string; url: string }> = []
    let cursor: string | undefined
    do {
      const response = await call(`list ${full(prefix)}`, "", {
        query: { limit: String(LIST_PAGE), prefix: full(prefix), ...(cursor ? { cursor } : {}) },
      })
      const page = (await response.json()) as {
        blobs: Array<{ pathname: string; url: string }>
        cursor?: string
        hasMore?: boolean
      }
      for (const { pathname, url } of page.blobs) {
        const key = pathname.slice(base.length)
        if (underPrefix(key, prefix)) blobs.push({ key, url })
      }
      cursor = page.hasMore ? page.cursor : undefined
    } while (cursor)
    return blobs.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  }

  /** Deletes by the URLs the API gave; the API is not asked about a URL built here. */
  async function remove(urls: string[]): Promise<void> {
    for (let at = 0; at < urls.length; at += DELETE_BATCH) {
      const response = await call("delete", "/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ urls: urls.slice(at, at + DELETE_BATCH) }),
      })
      await response.body?.cancel()
    }
  }

  return namedDriver("vercel-blob", {
    getItem: live,
    async setItem(key, value, expires) {
      const response = await call(`PUT ${full(key)}`, "/", {
        method: "PUT",
        query: { pathname: full(key) },
        headers: {
          "x-vercel-blob-access": "private",
          "x-add-random-suffix": "0",
          "x-allow-overwrite": "1",
          "x-content-type": "application/octet-stream",
        },
        body: wrap(value, expires) as Uint8Array<ArrayBuffer>,
      })
      await response.body?.cancel()
    },
    hasItem: async (key) => (await live(key)) !== undefined,
    async removeItem(key) {
      const response = await call(`head ${full(key)}`, "", { query: { url: full(key) } }, 404)
      if (response.status === 404) {
        await response.body?.cancel()
        return
      }
      await remove([((await response.json()) as { url: string }).url])
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const { key } of await blobsUnder(prefix)) if ((await live(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      await remove((await blobsUnder(prefix)).map(({ url }) => url))
    },
    async getMeta(key) {
      const response = await read(full(key), { range: `bytes=0-${HEADER_MAX - 1}` })
      if (response.status === 404) {
        await response.body?.cancel()
        return undefined
      }
      if (!response.ok) throw await errorOf(`GET ${full(key)}`, response)
      const bytes = new Uint8Array(await response.arrayBuffer())
      const total = /\/(\d+)$/.exec(response.headers.get("content-range") ?? "")?.[1]
      const meta = wrappedMeta(
        bytes,
        response.status === 206 && total !== undefined ? Number(total) : bytes.length,
        `vercel-blob:${full(key)}`,
      )
      const modified = response.headers.get("last-modified")
      return meta && { ...meta, ...(modified ? { mtime: new Date(modified) } : {}) }
    },
  })
}

export default vercelBlobDriver
