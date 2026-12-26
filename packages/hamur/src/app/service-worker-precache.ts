/** The structure of `#hamur/service-worker` that `precache()` reads. */
export interface PrecacheManifest {
  buildId: string
  baseURL: string
  revision: string
  immutable: readonly { url: string; size: number }[]
  publicFiles: readonly { url: string; size: number }[]
  prerendered: readonly { url: string }[]
  /** A static build lists every document its host answers, so a query changes none of them; a server preset renders per request. */
  staticOutput?: boolean
  /** The URL of the manifest a server preset answers per request, which no list can hold. */
  webManifest?: string
  /** `<baseURL><app.buildAssetsDir>`, which tells an unscoped cache of this app from another app's; absent when the directory is the root. */
  assets?: string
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
export const DEFAULT_MAX_ANSWERS = 50

const VERSION_FILE = "_version.json"
const BUILD_HEADER = "x-hamur-build"
const NAMED_BUILD = /"buildId":"[0-9a-f]{16}"/

/** What the name of every cache of the app at `baseURL` starts with. */
export const cachePrefix = (baseURL: string): string => `hamur:${baseURL.replace(/\/+$/, "")}/:`

// The unregistering worker holds the text of this function, so it reads nothing outside of it.
/** Deletes the caches named with `prefix` but those in `keep`, and each unscoped `hamur-<revision>` pair that holds a file below `assets`. */
export async function deleteCaches(
  caches: CacheStorage,
  prefix: string,
  assets: string | undefined,
  keep: readonly string[],
): Promise<void> {
  const own: string[] = []
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix)) own.push(name)
    else if (assets !== undefined && /^hamur-[0-9a-f]{16}$/.test(name)) {
      const files = await (await caches.open(name)).keys()
      if (files.some((file) => file.url.startsWith(assets))) own.push(name, `${name}-answers`)
    }
  }
  await Promise.all(own.filter((name) => !keep.includes(name)).map((name) => caches.delete(name)))
}

/** The listeners of `precache()`; `revision` `"dev"` adds only `message` and `activate`. */
export function createPrecache(
  scope: PrecacheScope,
  manifest: PrecacheManifest,
): (options?: { maxFileSize?: number; maxAnswers?: number }) => void {
  return ({ maxFileSize = DEFAULT_MAX_FILE_SIZE, maxAnswers = DEFAULT_MAX_ANSWERS } = {}) => {
    if (!Number.isInteger(maxAnswers) || maxAnswers < 0)
      throw new TypeError(`precache() maxAnswers must be an integer of 0 or more (got ${JSON.stringify(maxAnswers)})`)
    const { origin } = scope.location
    const base = `${manifest.baseURL.replace(/\/+$/, "")}/`
    const prefix = cachePrefix(manifest.baseURL)
    const cacheName = `${prefix}${manifest.revision}`
    const answersName = `${cacheName}:answers`
    const absolute = (url: string): string => new URL(url, origin).href
    const assets = manifest.assets === undefined ? undefined : absolute(manifest.assets)
    const files = [...manifest.immutable, ...manifest.publicFiles]
      .filter((file) => file.size <= maxFileSize)
      .map((file) => absolute(file.url))
    const documents = manifest.prerendered.some((file) => file.url === base) ? [absolute(base)] : []
    const { fallback } = manifest
    const shell = fallback && absolute(fallback.url)
    const list = fallback?.payloads === undefined ? undefined : absolute(fallback.payloads)
    const webManifest = manifest.webManifest === undefined ? undefined : absolute(manifest.webManifest)
    const listed = new Set(manifest.prerendered.map((file) => absolute(file.url)))
    const pages = new Set(
      manifest.prerendered.filter((file) => !file.url.endsWith("/_payload.json")).map((file) => absolute(file.url)),
    )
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
        deleteCaches(scope.caches, prefix, assets, [cacheName, answersName])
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
              ...[shell, list, webManifest].flatMap((url) =>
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

    /** Whether `response` names no other build than the worker's; a page without a payload names none. */
    const ofThisBuild = async (response: Response): Promise<boolean> => {
      const answeredBy = response.headers.get(BUILD_HEADER)
      if (answeredBy !== null) return answeredBy === manifest.buildId
      if (!/\b(?:html|json)\b/i.test(response.headers.get("content-type") ?? "")) return true
      const text = await response.text()
      return text.includes(`"buildId":"${manifest.buildId}"`) || !NAMED_BUILD.test(text)
    }

    const store = async (key: string, response: Response): Promise<void> =>
      (await scope.caches.open(cacheName)).put(key, response)

    let answering: Promise<unknown> = Promise.resolve()
    const storeAnswer = (key: string, response: Response): Promise<void> => {
      const done = answering.then(async () => {
        const cache = await scope.caches.open(answersName)
        await cache.put(key, response)
        const stored = await cache.keys()
        await Promise.all(stored.slice(0, Math.max(0, stored.length - maxAnswers)).map((old) => cache.delete(old)))
      })
      answering = done.catch(() => {})
      return done
    }

    const lookup = async (key: string): Promise<Response | undefined> => {
      const files = await scope.caches.open(cacheName)
      return (await files.match(key)) ?? (await (await scope.caches.open(answersName)).match(key))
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
            event.waitUntil(store(key, response.clone()))
          return response
        })

    const networkFirst = (
      event: FetchEvent,
      key: string,
      where: "files" | "answers" | undefined,
      preload = false,
    ): Promise<Response> =>
      (preload
        ? Promise.resolve(event.preloadResponse).then((early) => early ?? scope.fetch(event.request))
        : scope.fetch(event.request)
      ).then(
        (response) => {
          if (where && !(where === "answers" && maxAnswers === 0) && storable(event.request, response)) {
            const copy = response.clone()
            event.waitUntil(
              ofThisBuild(response.clone()).then((own) =>
                own ? (where === "files" ? store : storeAnswer)(key, copy) : undefined,
              ),
            )
          }
          return response
        },
        async (error: unknown) => {
          const hit = await lookup(key)
          if (hit) return hit
          const page = event.request.mode === "navigate" && !known.has(key) && fallback?.answers(new URL(key))
          const document =
            page && shell !== undefined ? await (await scope.caches.open(cacheName)).match(shell) : undefined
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
      const path = `${origin}${url.pathname}`
      if (request.mode === "navigate" && same) {
        const listedPage = pages.has(path)
        if (manifest.staticOutput)
          return void event.respondWith(networkFirst(event, path, listedPage ? "files" : undefined, true))
        const where = url.search ? undefined : listedPage ? "files" : "answers"
        return void event.respondWith(networkFirst(event, `${path}${url.search}`, where, true))
      }
      if (same && (url.pathname.endsWith("/_payload.json") || path === list))
        return void event.respondWith(networkFirst(event, path, listed.has(path) ? "files" : undefined))
      if (same && url.pathname.startsWith(`${base}_hamur/fn/`))
        return void event.respondWith(networkFirst(event, key, "answers"))
      if (same && path === webManifest) return void event.respondWith(networkFirst(event, path, "files"))
      if (!origins.has(url.origin)) return
      if (same && url.pathname.startsWith(`${base}_hamur/`) && !/\.[^/]+$/.test(url.pathname)) return
      event.respondWith(cacheFirst(event, key, true))
    })
  }
}
