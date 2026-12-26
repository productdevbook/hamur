import type { AppContext } from "./app.ts"
import { providePart } from "./parts.ts"
import { restored, visiting } from "./once-context.ts"

export type CallOnceMode = "render" | "navigation"

const onceScope = () => ({ done: new Set<string>(), running: new Map<string, Promise<void>>() })

export interface OnceNavigation {
  scope?: ReturnType<typeof onceScope>
}

interface Once {
  render: ReturnType<typeof onceScope>
  navigation: ReturnType<typeof onceScope>
}

const stores = new WeakMap<object, Once>()

function storeOf(app: AppContext): Once {
  let once = stores.get(app)
  if (!once) {
    once = { render: onceScope(), navigation: onceScope() }
    stores.set(app, once)
    providePart("commitOnceNavigation", commitOnceNavigation)
  }
  return once
}

function commitOnceNavigation(app: AppContext, scope?: OnceNavigation): void {
  const once = stores.get(app)
  if (once) once.navigation = scope?.scope ?? onceScope()
}

/** The keys the server ran, for `payload.once`. */
export function onceKeys(app: AppContext): string[] {
  const once = stores.get(app)
  return once ? [...once.render.done, ...once.navigation.done] : []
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
  const visit = visiting.get(app)
  const navigation = visit ? (visit.scope ??= onceScope()) : once.navigation
  const { done, running } = mode === "navigation" ? navigation : once.render
  const server = restored.get(app)
  if (done.has(key) || (server && (mode === "render" || server.hydrating) && server.keys.has(key)))
    return Promise.resolve()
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
