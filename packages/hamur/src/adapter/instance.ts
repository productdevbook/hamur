import type { AppContext } from "../app/app.ts"

const prepared = new WeakMap<object, unknown>()
const beforeMounted = new WeakSet<object>()
const browserApps = new WeakSet<object>()

/** The client entry marks its app context, so `setAdapterInstance` runs `app:beforeMount` for it and for no server app. */
export function markBrowserApp(app: object): void {
  browserApps.add(app)
}

/** Sets `app.adapter` and calls `app:adapter` once per app context and adapter instance; `null` counts once per context. In the browser (`markBrowserApp`) the first call then runs `app:beforeMount`. */
export async function setAdapterInstance(app: object | undefined, instance: unknown): Promise<void> {
  if (!app) return
  const context = app as AppContext
  context.adapter = instance
  if (prepared.has(app) && (instance === null || prepared.get(app) === instance)) return
  prepared.set(app, instance)
  await context.hooks?.callHook("app:adapter", instance, context)
  if (browserApps.has(app) && !beforeMounted.has(app)) {
    beforeMounted.add(app)
    await context.hooks?.callHook("app:beforeMount", context)
  }
}
