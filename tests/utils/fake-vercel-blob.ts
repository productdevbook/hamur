export const FAKE_BLOB_TOKEN = "vercel_blob_rw_teststore_secret"

interface Stored {
  bytes: Uint8Array
  access: string
  modified: Date
  url: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const failure = (status: number, code: string, message: string) => json({ error: { code, message } }, status)

/**
 * The Vercel Blob REST API as `@vercel/blob@2.8.2` meets it, on one `Bun.serve`. API (token, `x-api-version: 13`, the store id and
 * request headers the client always sends): `PUT /api/blob/?pathname=` (refuses an overwrite without `x-allow-overwrite`, adds a
 * random suffix unless `x-add-random-suffix: 0`), `GET /api/blob?url=` (head, by pathname or URL), `GET /api/blob?prefix&cursor&limit`
 * (two blobs per page when `pageSize` is set; `/api/blob/` is a 404), `POST /api/blob/delete` with `{ urls }`, which removes only a
 * blob whose URL is exactly the one the API returned and answers 404 `not_found` for any other. Content: `GET /content/<store>/<access>/<pathname>`
 * with one `Range`; a private blob needs the token, and a read is served from a CDN cache (the first bytes it saw) unless `?cache=0`.
 * `fail(n, status, code, pathname?)` answers the next `n` API calls with that error; with a pathname, only calls that name it (the
 * `url` of a head, the `pathname` of a PUT), since the storage layer sends an item's and its metadata record's calls together.
 */
export function fakeVercelBlob(options: { pageSize?: number } = {}) {
  const blobs = new Map<string, Stored>()
  const edge = new Map<string, Uint8Array>()
  const counts = { deletes: 0, puts: 0, lists: 0, heads: 0, calls: 0 }
  const requests: Array<{ method: string; path: string; headers: Record<string, string> }> = []
  const deleted: string[][] = []
  const pageSize = options.pageSize ?? 1000
  const failing: Array<{ status: number; code: string; pathname?: string }> = []
  const authorized = (request: Request) => request.headers.get("authorization") === `Bearer ${FAKE_BLOB_TOKEN}`
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      const path = decodeURIComponent(url.pathname)
      const origin = url.origin
      if (path.startsWith("/content/")) {
        const [, , store, access, ...rest] = path.split("/")
        const pathname = rest.join("/")
        const found = blobs.get(pathname)
        if (store !== "teststore" || !found || found.access !== access)
          return new Response("Not found", { status: 404 })
        if (access === "private" && !authorized(request)) return new Response("Forbidden", { status: 403 })
        let bytes = found.bytes
        if (url.searchParams.get("cache") !== "0") {
          if (!edge.has(pathname)) edge.set(pathname, found.bytes)
          bytes = edge.get(pathname)!
        }
        const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.get("range") ?? "")
        const common = { "last-modified": found.modified.toUTCString() }
        if (!range) return new Response(bytes.slice(), { headers: common })
        const end = Math.min(Number(range[2]), bytes.length - 1)
        return new Response(bytes.slice(Number(range[1]), end + 1), {
          status: 206,
          headers: { ...common, "content-range": `bytes ${range[1]}-${end}/${bytes.length}` },
        })
      }
      counts.calls++
      requests.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        headers: Object.fromEntries(request.headers),
      })
      const named = url.searchParams.get("url") ?? url.searchParams.get("pathname")
      const at = failing.findIndex((entry) => entry.pathname === undefined || entry.pathname === named)
      if (at >= 0) {
        const [injected] = failing.splice(at, 1)
        return failure(injected!.status, injected!.code, "injected by the test")
      }
      if (!authorized(request))
        return failure(403, "forbidden", "Access denied, please provide a valid token for this resource.")
      if (request.headers.get("x-api-version") !== "13") return failure(400, "bad_request", "Unsupported x-api-version")
      if (
        request.headers.get("x-vercel-blob-store-id") !== "teststore" ||
        !request.headers.get("x-api-blob-request-id") ||
        !request.headers.has("x-api-blob-request-attempt")
      ) {
        return failure(400, "bad_request", "Missing request headers")
      }
      const urlOf = (pathname: string, access: string) => `${origin}/content/teststore/${access}/${pathname}`
      if (request.method === "PUT" && url.pathname === "/api/blob/") {
        counts.puts++
        const pathname = url.searchParams.get("pathname")!
        const access = request.headers.get("x-vercel-blob-access")
        if (access !== "public" && access !== "private")
          return failure(400, "bad_request", "x-vercel-blob-access is missing")
        if (blobs.has(pathname) && request.headers.get("x-allow-overwrite") !== "1")
          return failure(400, "bad_request", "This blob already exists, use `allowOverwrite: true`.")
        const name =
          request.headers.get("x-add-random-suffix") === "0"
            ? pathname
            : `${pathname}-${crypto.randomUUID().slice(0, 8)}`
        blobs.set(name, {
          bytes: new Uint8Array(await request.arrayBuffer()),
          access,
          modified: new Date(),
          url: urlOf(name, access),
        })
        return json({ pathname: name, url: blobs.get(name)!.url })
      }
      if (request.method === "GET" && url.pathname === "/api/blob" && url.searchParams.has("url")) {
        counts.heads++
        const target = url.searchParams.get("url")!
        const found = [...blobs.entries()].find(([pathname, blob]) => pathname === target || blob.url === target)
        if (!found) return failure(404, "not_found", "The requested blob does not exist")
        return json({
          pathname: found[0],
          url: found[1].url,
          size: found[1].bytes.length,
          uploadedAt: found[1].modified.toISOString(),
        })
      }
      if (request.method === "GET" && url.pathname === "/api/blob") {
        counts.lists++
        const prefix = url.searchParams.get("prefix") ?? ""
        const names = [...blobs.keys()].filter((name) => name.startsWith(prefix)).sort()
        const start = Number(url.searchParams.get("cursor") ?? 0)
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 1000), pageSize)
        const hasMore = start + limit < names.length
        return json({
          blobs: names.slice(start, start + limit).map((pathname) => ({
            pathname,
            url: blobs.get(pathname)!.url,
            size: blobs.get(pathname)!.bytes.length,
            uploadedAt: blobs.get(pathname)!.modified.toISOString(),
          })),
          hasMore,
          ...(hasMore ? { cursor: String(start + limit) } : {}),
        })
      }
      if (request.method === "POST" && url.pathname === "/api/blob/delete") {
        counts.deletes++
        const { urls } = (await request.json()) as { urls: string[] }
        deleted.push(urls)
        const names = urls.map((item) => [...blobs.entries()].find(([, blob]) => blob.url === item)?.[0])
        if (names.some((name) => name === undefined))
          return failure(404, "not_found", "A blob to delete does not exist")
        for (const name of names) {
          blobs.delete(name!)
          edge.delete(name!)
        }
        return json({})
      }
      return failure(404, "not_found", "Not found")
    },
  })
  const origin = `http://127.0.0.1:${server.port}`
  return {
    origin,
    api: `${origin}/api/blob`,
    content: (storeId: string) => `${origin}/content/${storeId.toLowerCase()}/private`,
    blobs,
    counts,
    requests,
    deleted,
    fail: (times: number, status: number, code: string, pathname?: string) =>
      void failing.push(...Array.from({ length: times }, () => ({ status, code, pathname }))),
    clearFailures: () => void (failing.length = 0),
    stop: () => void server.stop(true),
  }
}
