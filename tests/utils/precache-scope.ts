import type { PrecacheScope } from "../../packages/hamur/src/app/service-worker-precache.ts"

interface Listener {
  (event: unknown): void
}

export interface FetchRequest {
  url: string
  method?: string
  mode?: string
  headers?: Record<string, string>
  /** What `event.preloadResponse` resolves to; a rejected promise makes it reject. */
  preload?: Response | Promise<Response>
}

/** A service worker global scope with in-memory `caches`, a `fetch` that answers from `network` (or fails while `offline`), and the listeners the worker registered. */
export function createPrecacheScope(network: Record<string, string> = {}, origin = "http://localhost") {
  const stores = new Map<string, Map<string, Response>>()
  const listeners = new Map<string, Listener>()
  const answered: string[] = []
  const state = {
    offline: false,
    claimed: false,
    skipped: false,
    preloadSupported: true,
    preloadEnabled: false,
    preloadEnableFails: false,
    headers: {} as Record<string, Record<string, string>>,
  }

  const cacheOf = (map: Map<string, Response>) => ({
    match: async (key: string) => map.get(key)?.clone(),
    put: async (key: string, response: Response) => {
      map.delete(key)
      map.set(key, response)
    },
    keys: async () => [...map.keys()].map((key) => new Request(key)),
    delete: async (request: string | Request) => map.delete(typeof request === "string" ? request : request.url),
    addAll: async (urls: string[]) => {
      const responses = await Promise.all(urls.map((url) => scope.fetch(url)))
      urls.forEach((url, index) => map.set(url, responses[index]!))
    },
  })

  const scope = {
    addEventListener: (type: string, listener: Listener) => void listeners.set(type, listener),
    skipWaiting: async () => void (state.skipped = true),
    clients: { claim: async () => void (state.claimed = true) },
    registration: {
      get navigationPreload() {
        return state.preloadSupported
          ? {
              enable: async () => {
                if (state.preloadEnableFails) throw new TypeError("Navigation preload failed")
                state.preloadEnabled = true
              },
            }
          : undefined
      },
    },
    location: { origin },
    caches: {
      open: async (name: string) => {
        if (!stores.has(name)) stores.set(name, new Map())
        return cacheOf(stores.get(name)!)
      },
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
    fetch: async (input: string | FetchRequest): Promise<Response> => {
      const url = typeof input === "string" ? input : input.url
      answered.push(url)
      if (state.offline) throw new TypeError("Failed to fetch")
      const { pathname } = new URL(url)
      const headers = state.headers[pathname] ?? {}
      return new Response(network[pathname] ?? `content of ${pathname}`, { status: 200, headers })
    },
  }

  const settle = async (event: { pending: Promise<unknown>[] }) => void (await Promise.all(event.pending))

  return {
    scope: scope as unknown as PrecacheScope,
    stores,
    network: answered,
    get offline() {
      return state.offline
    },
    set offline(value: boolean) {
      state.offline = value
    },
    get claimed() {
      return state.claimed
    },
    get skipped() {
      return state.skipped
    },
    get preloadEnabled() {
      return state.preloadEnabled
    },
    /** Removes `registration.navigationPreload`, as in a browser without the API. */
    withoutNavigationPreload() {
      state.preloadSupported = false
    },
    /** Makes `registration.navigationPreload.enable()` reject. */
    failNavigationPreload() {
      state.preloadEnableFails = true
    },
    has: (type: string) => listeners.has(type),
    /** Sets the headers the network answers `pathname` with. */
    answerWith(pathname: string, headers: Record<string, string>) {
      state.headers[pathname] = headers
    },
    async dispatch(type: "install" | "activate" | "message", data?: unknown): Promise<void> {
      const event = {
        pending: [] as Promise<unknown>[],
        data,
        waitUntil(promise: Promise<unknown>) {
          this.pending.push(promise)
        },
      }
      listeners.get(type)?.(event)
      await settle(event)
    },
    /** The answer the worker gave, or `undefined` when it did not call `respondWith`; a failure rejects. */
    async request({
      url,
      method = "GET",
      mode = "cors",
      headers = {},
      preload,
    }: FetchRequest): Promise<Response | undefined> {
      const answer: { response?: Promise<Response> } = {}
      const event = {
        pending: [] as Promise<unknown>[],
        request: { url: new URL(url, origin).href, method, mode, headers: new Headers(headers) },
        preloadResponse: Promise.resolve(preload),
        waitUntil(promise: Promise<unknown>) {
          this.pending.push(promise)
        },
        respondWith(promise: Promise<Response>) {
          answer.response = promise
        },
      }
      listeners.get("fetch")?.(event)
      const result = answer.response === undefined ? undefined : await answer.response.finally(() => settle(event))
      await settle(event)
      return result
    },
  }
}
