import {
  createApp,
  createSSRApp,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  shallowRef,
  useId,
} from "vue"
import type { AppConfig, Component } from "vue"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import {
  fetchServerComponent,
  reportClientError,
  reportIslandError,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { clientFallbackIds } from "../client-fallback.ts"
import { AppKey, createRoot } from "../context.ts"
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

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component {
  return defineComponent({
    name: `${name}.server`,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const app = inject(AppKey)!
      const uid = useId()
      const textOf = () => serverComponentProps(name, { ...attrs }, slots.default !== undefined)
      const initial = takeServerHTML(app, uid, name)
      const view = shallowRef<ServerComponentView>({ html: initial ?? "" })
      const failed = shallowRef<{ error: unknown }>()
      let requested = initial === undefined ? undefined : textOf()
      let controller: AbortController | undefined
      let head: HeadEntry | undefined
      const sync = () => {
        const text = textOf()
        if (text === requested) return
        requested = text
        controller?.abort()
        const current = (controller = new AbortController())
        fetchServerComponent(app, name, text, current.signal)
          .then((next) => {
            if (current.signal.aborted) return
            head?.dispose()
            head = next.head ? app.head.push(next.head) : undefined
            view.value = next
          })
          .catch((error: unknown) => {
            if (!current.signal.aborted) failed.value = { error }
          })
      }
      onMounted(sync)
      onUpdated(sync)
      onBeforeUnmount(() => {
        controller?.abort()
        head?.dispose()
      })
      return () => {
        if (failed.value) throw failed.value.error
        textOf()
        return h("hamur-component", {
          name,
          uid,
          ...serverComponentAttributes(name),
          innerHTML: view.value.html as string,
        })
      }
    },
  })
}
