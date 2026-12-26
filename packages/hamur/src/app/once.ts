import type { AppContext } from "./app.ts"

export type CallOnceMode = "render" | "navigation"

export const onceScope = () => ({ done: new Set<string>(), running: new Map<string, Promise<void>>() })

interface Once {
  render: ReturnType<typeof onceScope>
  navigation: ReturnType<typeof onceScope>
  fromServer: Set<string>
  hydrated: boolean
}

const stores = new WeakMap<object, Once>()

function storeOf(app: AppContext): Once {
  let once = stores.get(app)
  if (!once) {
    once = { render: onceScope(), navigation: onceScope(), fromServer: new Set(), hydrated: true }
    stores.set(app, once)
    const store = once
    app.hooks.hook("app:mounted", () => {
      store.hydrated = false
    })
  }
  return once
}

const visiting = new WeakMap<AppContext, ReturnType<typeof onceScope>>()

export function visitOnceNavigation(app: AppContext, scope: ReturnType<typeof onceScope>): () => void {
  visiting.set(app, scope)
  return () => {
    if (visiting.get(app) === scope) visiting.delete(app)
  }
}

export function commitOnceNavigation(app: AppContext, scope = onceScope()): void {
  visiting.delete(app)
  const once = stores.get(app)
  if (once) once.navigation = scope
}

/** The keys the server ran, for `payload.once`. */
export function onceKeys(app: AppContext): string[] {
  const once = stores.get(app)
  return once ? [...once.render.done, ...once.navigation.done] : []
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
  const navigation = visiting.get(app) ?? once.navigation
  const { done, running } = mode === "navigation" ? navigation : once.render
  if (done.has(key) || ((mode === "render" || once.hydrated) && once.fromServer.has(key))) return Promise.resolve()
  const active = once.render.running.get(key) ?? navigation.running.get(key)
  if (active) return active
  const { promise, resolve, reject } = Promise.withResolvers<void>()
  running.set(key, promise)
  const run = async () => {
    try {
      await fn()
      done.add(key)
      resolve()
    } catch (error) {
      reject(error)
    } finally {
      running.delete(key)
    }
  }
  void run()
  return promise
}
