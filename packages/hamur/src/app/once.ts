import type { AppContext } from "./app.ts"

export type CallOnceMode = "render" | "navigation"

interface Once {
  done: Set<string>
  navigation: Set<string>
  running: Map<string, Promise<void>>
  fromServer: Set<string>
  hydrated: boolean
}

const stores = new WeakMap<object, Once>()

function storeOf(app: AppContext): Once {
  let once = stores.get(app)
  if (!once) {
    once = { done: new Set(), navigation: new Set(), running: new Map(), fromServer: new Set(), hydrated: true }
    stores.set(app, once)
    const store = once
    app.hooks.hook("app:mounted", () => {
      store.hydrated = false
    })
    app.hooks.hook("page:start", (_route, info) => {
      if (!info?.refresh) store.navigation.clear()
    })
  }
  return once
}

/** The keys the server ran, for `payload.once`. */
export function onceKeys(app: AppContext): string[] {
  const once = stores.get(app)
  return once ? [...once.done, ...once.navigation] : []
}

/** Client start: `payload.once` is the set of keys the server already ran. */
export function restoreOnce(app: AppContext, keys: unknown): void {
  if (!Array.isArray(keys)) return
  const once = storeOf(app)
  for (const key of keys) if (typeof key === "string") once.fromServer.add(key)
}

/**
 * Runs `fn` once for `key`. `"render"`: once per page load, on the server recorded in `payload.once` so hydration
 * and later client renders skip it. `"navigation"`: once per request on the server, once per navigation on the client.
 * Calls of one key while `fn` runs share its promise; a rejection leaves the key not done.
 */
export function callOnce(
  app: AppContext,
  key: string,
  fn: () => unknown | Promise<unknown>,
  { mode = "render" }: { mode?: CallOnceMode } = {},
): Promise<void> {
  const once = storeOf(app)
  const skipped =
    mode === "render"
      ? once.done.has(key) || once.fromServer.has(key)
      : once.navigation.has(key) || (once.hydrated && once.fromServer.has(key))
  if (skipped) return Promise.resolve()
  const running = once.running.get(key)
  if (running) return running
  const promise = (async () => {
    try {
      await fn()
      ;(mode === "render" ? once.done : once.navigation).add(key)
    } finally {
      once.running.delete(key)
    }
  })()
  once.running.set(key, promise)
  return promise
}
