export const FAKE_BLOBS_TOKEN = "blobs-token"
export const FAKE_BLOBS_SITE = "site-1"
export const FAKE_BLOBS_DEPLOY = "deploy1"
export const FAKE_BLOBS_REGION = "us-east-2"

export interface FakeBlobsRequest {
  method: string
  /** `edge` (cached), `uncached`, `api` or `signed`. */
  via: "edge" | "uncached" | "api" | "signed"
  store: string
  key?: string
  region?: string
  cacheControl: string | null
  query: Record<string, string>
}

const decode = (part: string) => decodeURIComponent(part)

/**
 * The Netlify Blobs service as `@netlify/blobs` 11.1.7 sees it:
 * - the edge serves `/[region:<r>/]<siteID>/<store>[/<key>]` with a bearer token, the store name raw (a percent-encoded one is a 400)
 *   and a deploy store (`deploy:…`) only under a region; a listing or a read of a store nobody wrote is a 404;
 * - the cached edge answers a read from what it last gave for that URL until `expireCache()`, as an eventually consistent CDN does;
 *   the uncached edge always reads the truth; writes from either land in the truth;
 * - the API serves `/api/v1/blobs/<siteID>/<store>[/<key>]?region=`: a listing and a DELETE directly, a GET or PUT as a signed URL
 *   (`accept: application/json;type=signed-url`) that carries no token;
 * - a listing has two blobs a page with `next_cursor`.
 */
export function fakeNetlifyBlobs() {
  const stores = new Map<string, Map<string, Uint8Array>>()
  const requests: FakeBlobsRequest[] = []
  const cache = new Map<string, Response>()
  const failures: Array<{ status: number; headers?: Record<string, string> }> = []
  const signed = new Map<string, { method: string; store: string; key: string; region?: string }>()
  let signatureRefusals = 0
  let refused: { method?: string; key?: string } = {}
  let signatures = 0

  const failNext = (count: number, status: number, headers?: Record<string, string>) => {
    for (let i = 0; i < count; i++) failures.push({ status, headers })
  }

  async function storeRequest(
    request: Request,
    via: FakeBlobsRequest["via"],
    store: string,
    key: string | undefined,
    region: string | undefined,
    url: URL,
  ): Promise<Response> {
    const query = Object.fromEntries(url.searchParams)
    requests.push({
      method: request.method,
      via,
      store,
      ...(key === undefined ? {} : { key }),
      ...(region === undefined ? {} : { region }),
      cacheControl: request.headers.get("cache-control"),
      query,
    })
    const failure = failures.shift()
    if (failure) return new Response("failed", { status: failure.status, headers: failure.headers })
    const blobs = stores.get(store)
    if (key === undefined) {
      if (request.method !== "GET" || !blobs) return new Response("not found", { status: 404 })
      const keys = [...blobs.keys()].filter((name) => name.startsWith(query.prefix ?? "")).sort()
      const start = Number(query.cursor ?? 0)
      const next = start + 2 < keys.length ? String(start + 2) : undefined
      return Response.json({
        blobs: keys.slice(start, start + 2).map((name) => ({ key: name, etag: "e" })),
        directories: [],
        ...(next ? { next_cursor: next } : {}),
      })
    }
    if (request.method === "GET") {
      const value = blobs?.get(key)
      return value ? new Response(value.slice() as Uint8Array<ArrayBuffer>) : new Response("not found", { status: 404 })
    }
    if (request.method === "PUT") {
      const body = new Uint8Array(await request.arrayBuffer())
      if (!blobs) stores.set(store, new Map([[key, body]]))
      else blobs.set(key, body)
      return new Response(null, { status: 200 })
    }
    if (request.method === "DELETE") return new Response(null, { status: blobs?.delete(key) ? 204 : 404 })
    return new Response("method not allowed", { status: 405 })
  }

  async function edge(request: Request, cached: boolean): Promise<Response> {
    const url = new URL(request.url)
    if (request.headers.get("authorization") !== `Bearer ${FAKE_BLOBS_TOKEN}`)
      return new Response("unauthorized", { status: 401 })
    const parts = url.pathname.split("/").slice(1)
    let region: string | undefined
    if (parts[0]?.startsWith("region:")) region = parts.shift()!.slice("region:".length)
    const [site, store, key, ...rest] = parts
    if (site !== FAKE_BLOBS_SITE || !store || rest.length) return new Response("not found", { status: 404 })
    if (store.includes("%")) return new Response("store names are not percent-encoded", { status: 400 })
    if (store.startsWith("deploy:") !== (region !== undefined))
      return new Response(region ? "site stores have no region" : "deploy stores need a region", { status: 404 })
    const via = cached ? "edge" : "uncached"
    if (cached && request.method === "GET") {
      const hit = cache.get(url.toString())
      if (hit) {
        requests.push({
          method: "GET",
          via,
          store,
          ...(key === undefined ? {} : { key: decode(key) }),
          ...(region === undefined ? {} : { region }),
          cacheControl: null,
          query: Object.fromEntries(url.searchParams),
        })
        return hit.clone()
      }
    }
    const response = await storeRequest(request, via, store, key === undefined ? undefined : decode(key), region, url)
    if (cached && request.method === "GET" && response.status === 200) cache.set(url.toString(), response.clone())
    return response
  }

  async function api(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const signedPath = /^\/signed\/(.+)$/.exec(url.pathname)
    if (signedPath) {
      const grant = signed.get(signedPath[1]!)
      if (request.headers.get("authorization")) return new Response("a signed URL takes no token", { status: 400 })
      if (!grant || grant.method !== request.method) return new Response("bad signature", { status: 403 })
      if (
        signatureRefusals > 0 &&
        (refused.method ?? grant.method) === grant.method &&
        (refused.key ?? grant.key) === grant.key
      ) {
        signatureRefusals--
        return new Response("expired", { status: 403 })
      }
      return storeRequest(request, "signed", grant.store, grant.key, grant.region, url)
    }
    if (request.headers.get("authorization") !== `Bearer ${FAKE_BLOBS_TOKEN}`)
      return new Response("unauthorized", { status: 401 })
    const match = /^\/api\/v1\/blobs\/([^/]+)\/([^/]+)(?:\/(.+))?$/.exec(url.pathname)
    if (!match || match[1] !== FAKE_BLOBS_SITE) return new Response("not found", { status: 404 })
    const [, , store, rawKey] = match as unknown as [string, string, string, string | undefined]
    if (store.includes("%")) return new Response("store names are not percent-encoded", { status: 400 })
    const region = url.searchParams.get("region") ?? undefined
    if (store.startsWith("deploy:") !== (region !== undefined))
      return new Response("a deploy store needs a region", { status: 404 })
    const key = rawKey === undefined ? undefined : decode(rawKey)
    const wantsSigned = request.headers.get("accept") === "application/json;type=signed-url"
    if (key !== undefined && (request.method === "GET" || request.method === "PUT")) {
      if (!wantsSigned) return new Response("this fake serves items by signed URL only", { status: 400 })
      requests.push({
        method: request.method,
        via: "api",
        store,
        key,
        ...(region === undefined ? {} : { region }),
        cacheControl: request.headers.get("cache-control"),
        query: Object.fromEntries(url.searchParams),
      })
      const id = `s${++signatures}`
      signed.set(id, { method: request.method, store, key, region })
      return Response.json({ url: `${url.origin}/signed/${id}` })
    }
    return storeRequest(request, "api", store, key, region, url)
  }

  const cachedServer = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) =>
      new URL(request.url).pathname.startsWith("/api/") || new URL(request.url).pathname.startsWith("/signed/")
        ? api(request)
        : edge(request, true),
  })
  const uncachedServer = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: (request) => edge(request, false) })
  const edgeURL = `http://127.0.0.1:${cachedServer.port}`
  const uncachedEdgeURL = `http://127.0.0.1:${uncachedServer.port}`

  const encode = (context: object) => btoa(JSON.stringify(context))
  return {
    edgeURL,
    uncachedEdgeURL,
    /** The context of a function: edge access with both URLs. */
    context: (extra: Record<string, string | undefined> = {}) =>
      encode({
        edgeURL,
        uncachedEdgeURL,
        token: FAKE_BLOBS_TOKEN,
        siteID: FAKE_BLOBS_SITE,
        deployID: FAKE_BLOBS_DEPLOY,
        primaryRegion: FAKE_BLOBS_REGION,
        ...extra,
      }),
    /** The context of a build: API access only. */
    apiContext: (extra: Record<string, string | undefined> = {}) =>
      encode({
        apiURL: edgeURL,
        token: FAKE_BLOBS_TOKEN,
        siteID: FAKE_BLOBS_SITE,
        deployID: FAKE_BLOBS_DEPLOY,
        ...extra,
      }),
    stores,
    requests,
    failNext,
    failures,
    expireCache: () => cache.clear(),
    /** The next `count` signed URLs of the request `only` names (any request without it) answer 403, as an expired signature does. */
    refuseSignatures: (count: number, only: { method?: string; key?: string } = {}) => {
      signatureRefusals = count
      refused = only
    },
    stop: () => {
      cachedServer.stop(true)
      uncachedServer.stop(true)
    },
  }
}
