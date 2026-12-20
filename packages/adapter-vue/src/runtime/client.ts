import { createApp, createSSRApp } from "vue"
import type { AppConfig } from "vue"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import { clientFallbackIds, reportClientError, reportIslandError } from "hamur/adapter"
import { createRoot } from "../context.ts"
import type { HamurRoot } from "../context.ts"
import { devHydration } from "./hydration.ts"

export { installKeepAlive } from "../context.ts"

let root: HamurRoot | undefined

// `ErrorCodes` 0 and 1 of @vue/runtime-core 3.5.44: dev strings, then the production reference links.
const RENDER_INFO = new Set([
  "setup function",
  "render function",
  "https://vuejs.org/error-reference/#runtime-0",
  "https://vuejs.org/error-reference/#runtime-1",
])

/** A setup or render throw is a render failure; anything else shows the error page only when fatal. In dev the others reach the overlay; `import.meta.dev` is not defined in the dev client, `import.meta.hot` is. */
export function rootErrorHandler(app: ClientContext["app"]): NonNullable<AppConfig["errorHandler"]> {
  return (error, _instance, info) => {
    const render = RENDER_INFO.has(info)
    // Reported first, so the `window` listener knows the error that `reportError` raises again.
    reportClientError(app, error, { render })
    if (render) return
    if (import.meta.hot && typeof reportError === "function") reportError(error)
    else console.error(error)
  }
}

/**
 * The error handler of an island's own app: a setup or render throw fails the island, and the page stays. Any other error is
 * uncaught, as a React island's event handler throw is, so it reaches `window`.
 */
export function islandErrorHandler(app: ClientContext["app"], el: Element): NonNullable<AppConfig["errorHandler"]> {
  return (error, _instance, info) => {
    if (RENDER_INFO.has(info)) return reportIslandError(app, el, error, { render: true })
    if (typeof reportError === "function") reportError(error)
    else console.error(error)
  }
}

async function start(create: typeof createSSRApp, ctx: ClientContext): Promise<void> {
  root = createRoot(ctx)
  for (const id of create === createSSRApp && Array.isArray(ctx.payload.clientFallback)
    ? ctx.payload.clientFallback
    : [])
    clientFallbackIds.add(String(id))
  const app = create(root.component)
  app.config.errorHandler = rootErrorHandler(ctx.app)
  root.install(app)
  await setAdapterInstance(ctx.app, app)
  const watch = create === createSSRApp ? devHydration.watch?.(ctx.root) : undefined
  try {
    app.mount(ctx.root)
  } finally {
    watch?.done()
  }
}

export function hydrate(ctx: ClientContext): Promise<void> {
  return start(createSSRApp, ctx)
}

export function mount(ctx: ClientContext): Promise<void> {
  return start(createApp, ctx)
}

export function update(ctx: ClientContext): Promise<void> {
  if (!root) throw new Error("update() called before hydrate() or mount()")
  return root.update(ctx)
}

export { clientComponent } from "../client-component.ts"
