/** The structure of `#hamur/service-worker` that `precache()` reads. */
export interface PrecacheManifest {
  baseURL: string
  revision: string
  immutable: readonly { url: string; size: number }[]
  publicFiles: readonly { url: string; size: number }[]
  prerendered: readonly { url: string }[]
  /** The document a static host answers every address without a file with; only in a static build with `ssr: false`. */
  fallback?: {
    url: string
    /** The URL of `_payloads.json`, without which an offline click would look for the file of a page that has none. */
    payloads?: string
    /** Whether a page of the app may answer `url` (`createPageTest`). */
    answers(url: URL): boolean
  }
}

interface ExtendableEvent {
  waitUntil(promise: Promise<unknown>): void
}

interface FetchEvent extends ExtendableEvent {
  request: Request
  preloadResponse?: Promise<Response | undefined>
  respondWith(response: Promise<Response>): void
}

/** The part of `ServiceWorkerGlobalScope` the generated worker uses. */
export interface PrecacheScope {
  addEventListener(type: string, listener: (event: never) => void): void
  skipWaiting(): Promise<void>
  clients: { claim(): Promise<void> }
  registration: { navigationPreload?: { enable(): Promise<void> } }
  caches: CacheStorage
  fetch: typeof fetch
  location: { origin: string }
}

export const DEFAULT_MAX_FILE_SIZE = 2_097_152

const PREFIX = "hamur-"
const VERSION_FILE = "_version.json"

/** The listeners of `precache()`; `revision` `"dev"` adds only `message` and `activate`. */
export function createPrecache(
  scope: PrecacheScope,
  manifest: PrecacheManifest,
): (options?: { maxFileSize?: number }) => void {
  return ({ maxFileSize = DEFAULT_MAX_FILE_SIZE } = {}) => {
    const { origin } = scope.location
    const base = `${manifest.baseURL.replace(/\/+$/, "")}/`
    const cacheName = `${PREFIX}${manifest.revision}`
    const absolute = (url: string): string => new URL(url, origin).href
    const files = [...manifest.immutable, ...manifest.publicFiles]
      .filter((file) => file.size <= maxFileSize)
      .map((file) => absolute(file.url))
    const documents = manifest.prerendered.some((file) => file.url === base) ? [absolute(base)] : []
    const { fallback } = manifest
    const shell = fallback && absolute(fallback.url)
    const list = fallback?.payloads === undefined ? undefined : absolute(fallback.payloads)
    const known = new Set([...manifest.immutable, ...manifest.publicFiles].map((file) => absolute(file.url)))
    const precached = new Set(files)
    const origins = new Set([origin, ...manifest.immutable.map((file) => new URL(file.url, origin).origin)])

    const enablePreload = async (): Promise<void> => {
      if (manifest.revision === "dev") return
      try {
        await scope.registration.navigationPreload?.enable()
      } catch {}
    }

    scope.addEventListener("activate", (event: ExtendableEvent) => {
      event.waitUntil(
        scope.caches
          .keys()
          .then((names) =>
            Promise.all(
              names
                .filter((name) => name.startsWith(PREFIX) && name !== cacheName)
                .map((name) => scope.caches.delete(name)),
            ),
          )
          .then(() => scope.clients.claim())
          .then(() => enablePreload()),
      )
    })

    scope.addEventListener("message", (event: { data?: { type?: string } | null }) => {
      if (event.data?.type === "SKIP_WAITING") void scope.skipWaiting()
    })

    if (manifest.revision === "dev") return

    scope.addEventListener("install", (event: ExtendableEvent) => {
      event.waitUntil(
        scope.caches
          .open(cacheName)
          .then((cache) =>
            Promise.all([
              cache.addAll([...files, ...documents]),
              ...[shell, list].flatMap((url) =>
                url === undefined ? [] : [fetchFresh(url).then((response) => cache.put(url, response))],
              ),
            ]),
          ),
      )
    })

    const fetchFresh = async (url: string): Promise<Response> => {
      const response = await scope.fetch(url, { cache: "reload" })
      if (!response.ok) throw new TypeError(`${response.status} ${url}`)
      // A host that drops `.html` redirects the file, and a browser refuses a redirected answer to a navigation.
      return response.redirected ? new Response(await response.blob(), { headers: response.headers }) : response
    }

    const storable = (request: Request, response: Response): boolean =>
      response.status === 200 &&
      response.type !== "opaque" &&
      !response.redirected &&
      !request.headers.has("range") &&
      !/no-store/i.test(response.headers.get("cache-control") ?? "") &&
      !/text\/event-stream/i.test(response.headers.get("content-type") ?? "")

    const store = (event: FetchEvent, key: string, response: Response): void => {
      const copy = response.clone()
      event.waitUntil(scope.caches.open(cacheName).then((cache) => cache.put(key, copy)))
    }

    const cacheFirst = (event: FetchEvent, key: string, runtime: boolean): Promise<Response> =>
      scope.caches
        .open(cacheName)
        .then((cache) => cache.match(key))
        .then(async (hit) => {
          if (hit) return hit
          const response = await scope.fetch(event.request)
          if (
            runtime &&
            storable(event.request, response) &&
            /\bimmutable\b/i.test(response.headers.get("cache-control") ?? "")
          )
            store(event, key, response)
          return response
        })

    const networkFirst = (event: FetchEvent, key: string, ignoreSearch: boolean, preload = false): Promise<Response> =>
      (preload
        ? Promise.resolve(event.preloadResponse).then((early) => early ?? scope.fetch(event.request))
        : scope.fetch(event.request)
      ).then(
        (response) => {
          if (storable(event.request, response)) store(event, key, response)
          return response
        },
        async (error: unknown) => {
          const cache = await scope.caches.open(cacheName)
          const hit = await cache.match(key, { ignoreSearch })
          if (hit) return hit
          const page = event.request.mode === "navigate" && !known.has(key) && fallback?.answers(new URL(key))
          const document = page && shell !== undefined ? await cache.match(shell) : undefined
          if (document) return document
          throw error
        },
      )

    scope.addEventListener("fetch", (event: FetchEvent) => {
      const { request } = event
      if (request.method !== "GET" || request.headers.has("range")) return
      const url = new URL(request.url)
      url.hash = ""
      const key = url.href
      const same = url.origin === origin
      if (same && (url.pathname === `${base}sw.js` || url.pathname === `${base}${VERSION_FILE}`)) return
      if (precached.has(key)) return void event.respondWith(cacheFirst(event, key, false))
      if (request.mode === "navigate" && same) return void event.respondWith(networkFirst(event, key, false, true))
      if (same && (url.pathname.endsWith("/_payload.json") || `${origin}${url.pathname}` === list))
        return void event.respondWith(networkFirst(event, key, true))
      if (same && url.pathname.startsWith(`${base}_hamur/fn/`))
        return void event.respondWith(networkFirst(event, key, false))
      if (!origins.has(url.origin)) return
      if (same && url.pathname.startsWith(`${base}_hamur/`) && !/\.[^/]+$/.test(url.pathname)) return
      event.respondWith(cacheFirst(event, key, true))
    })
  }
}
