import { createSSRApp, defineComponent, h, useId } from "vue"
import type { Component } from "vue"
import { renderToString, renderToWebStream } from "vue/server-renderer"
import type { SSRContext } from "vue/server-renderer"
import {
  publicError,
  resetAnnouncerClaims,
  serverComponentAttributes,
  serverComponentProps,
  setAdapterInstance,
} from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import ClientFallback from "../components/ClientFallback.vue"
import { ssrRender as clientFallbackRender } from "../components/ClientFallback.server.ts"
import ErrorBoundary from "../components/ErrorBoundary.vue"
import { ssrRender } from "../components/ErrorBoundary.server.ts"
import { RouteBoundary } from "../route-boundary.ts"
import { ssrRender as routeBoundaryRender } from "../route-boundary.server.ts"
import { DocumentWaitsKey, HeadPatchesKey, createRoot, installKeepAlive } from "../context.ts"
import { createIslandRoot } from "../island-root.ts"
import * as keepAlive from "../keepalive.ts"

installKeepAlive(keepAlive)

;(ErrorBoundary as { ssrRender?: unknown }).ssrRender = ssrRender
;(ClientFallback as { ssrRender?: unknown }).ssrRender = clientFallbackRender
;(RouteBoundary as { ssrRender?: unknown }).ssrRender = routeBoundaryRender

/** A throw no `ErrorBoundary` caught fails the render, so the handler answers the error page with its status. */
export async function render(ctx: RenderContext): Promise<RenderResult> {
  resetAnnouncerClaims(ctx.app)
  const root = createRoot(ctx, true)
  const app = createSSRApp(root.component)
  root.install(app)
  const headPatches: Array<() => void> = []
  app.provide(HeadPatchesKey, headPatches)
  await setAdapterInstance(ctx.app, app)
  let failed: { error: unknown } | undefined
  const previous = app.config.errorHandler
  let shellRead = false
  app.config.errorHandler = (error, instance, info) => {
    if (shellRead) void publicError(ctx.app, error)
    else if (!failed) failed = { error }
    else if (failed.error !== error) console.error(error)
    previous?.(error, instance, info)
  }
  const ssrContext: SSRContext = {}
  if (ctx.stream) {
    const waits: Array<Promise<void>> = []
    app.provide(DocumentWaitsKey, waits)
    const body = await afterShell(renderToWebStream(app, ssrContext), (error) => void publicError(ctx.app, error))
    await documentsRendered(ctx.app, waits)
    shellRead = true
    if (failed) {
      void body.cancel().catch(() => {})
      throw failed.error
    }
    for (const patch of headPatches) patch()
    return { body }
  }
  const body = await renderToString(app, ssrContext)
  if (failed) throw failed.error
  for (const patch of headPatches) patch()
  return ssrContext.teleports && Object.keys(ssrContext.teleports).length
    ? { body, teleports: ssrContext.teleports }
    : { body }
}

/** The page's app instance while its islands render as apps of their own, so `app.adapter` is the page's again once they are done. */
const islandsRendering = new WeakMap<object, { page: unknown; count: number }>()

/** `component` as an app of its own, its ids prefixed with `ctx.idPrefix` as `hydrateIsland` prefixes them. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string }> {
  // `renderIsland` calls this inside the page's render, whose current instance a nested app would take over.
  await Promise.resolve()
  const root = createIslandRoot(component, props, ctx, true)
  const app = createSSRApp(root.component)
  app.config.idPrefix = ctx.idPrefix
  root.install(app)
  const headPatches: Array<() => void> = []
  app.provide(HeadPatchesKey, headPatches)
  let rendering = islandsRendering.get(ctx.app)
  if (!rendering) islandsRendering.set(ctx.app, (rendering = { page: ctx.app.adapter, count: 0 }))
  rendering.count++
  try {
    await setAdapterInstance(ctx.app, app)
    let failed: { error: unknown } | undefined
    const previous = app.config.errorHandler
    app.config.errorHandler = (error, instance, info) => {
      failed ??= { error }
      previous?.(error, instance, info)
    }
    const html = await renderToString(app, {})
    if (failed) throw failed.error
    for (const patch of headPatches) patch()
    return { html }
  } finally {
    if (--rendering.count === 0) {
      islandsRendering.delete(ctx.app)
      ctx.app.adapter = rendering.page
    }
  }
}

/** Settles once the render waits on no async data and on no component file: the head the core writes next names the components of the documents rendered until then. A file that failed throws where its document renders. */
async function documentsRendered(app: AppContext, waits: Array<Promise<void>>): Promise<void> {
  const { asyncData } = app
  for (;;) {
    // Vue renders below a component that waited in the microtasks after its wait.
    await new Promise((resolve) => setTimeout(resolve, 0))
    const loading = waits.splice(0)
    if (!loading.length && !asyncData?.keys().some((key) => asyncData.get(key)?.status === "pending")) return
    await Promise.all([asyncData?.settled(), ...loading.map((file) => file.catch(() => {}))])
  }
}

/** Vue's web stream errors its controller on a late throw; the shell is read here so a throw before it rejects the render, and a later one ends the stream instead of rejecting. */
async function afterShell(
  stream: ReadableStream<Uint8Array>,
  late: (error: unknown) => void,
): Promise<ReadableStream<Uint8Array>> {
  const reader = stream.getReader()
  const first = await reader.read()
  if (first.done) return new ReadableStream({ start: (controller) => controller.close() })
  return new ReadableStream<Uint8Array>({
    start: (controller) => controller.enqueue(first.value),
    async pull(controller) {
      const chunk = await reader
        .read()
        .catch((error: unknown) => (late(error), { done: true as const, value: undefined }))
      if (chunk.done) controller.close()
      else controller.enqueue(chunk.value)
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

/** The server side of a client-only component renders nothing: the comment Vue writes for an empty render. */
export function clientComponent(): Component {
  return defineComponent({ name: "ClientComponent", render: () => null })
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(name: string, component: Component): Component {
  return defineComponent({
    name: `${name}.server`,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const uid = useId()
      return () => {
        const props = { ...attrs }
        serverComponentProps(name, props, slots.default !== undefined)
        return h("hamur-component", { name, uid, ...serverComponentAttributes(name) }, [h(component, props)])
      }
    },
  })
}
