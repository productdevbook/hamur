import type { AppContext } from "./app.ts"
import type { OnceNavigation } from "./once.ts"
import { peekPart } from "./parts.ts"

export const visiting = new WeakMap<AppContext, OnceNavigation>()
export const restored = new WeakMap<AppContext, { keys: Set<string>; hydrating: boolean }>()

/** Middleware may be the first code to load callOnce. Keep its destination until the step finishes. */
export function visitOnceNavigation(app: AppContext, scope: OnceNavigation): () => void {
  visiting.set(app, scope)
  return () => {
    if (visiting.get(app) === scope) visiting.delete(app)
  }
}

export function commitOnceNavigation(app: AppContext, scope: OnceNavigation): void {
  visiting.delete(app)
  peekPart("commitOnceNavigation")?.(app, scope)
}

/** The server's navigation keys only cover hydration, even when callOnce loads after mount. */
export function restoreOnce(app: AppContext, keys: unknown): void {
  if (!Array.isArray(keys) || !keys.length) return
  const server = { keys: new Set(keys.filter((key): key is string => typeof key === "string")), hydrating: true }
  restored.set(app, server)
  app.hooks.hookOnce("app:mounted", () => {
    server.hydrating = false
  })
}
