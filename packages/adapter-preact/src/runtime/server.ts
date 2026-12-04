import { h, options } from "preact"
import type { ComponentChild, ComponentType } from "preact"
import { useId } from "preact/hooks"
import { renderToString } from "preact-render-to-string"
import { renderToReadableStream } from "preact-render-to-string/stream"
import {
  publicError,
  renderInPasses,
  serverComponentAttributes,
  serverComponentProps,
  setAdapterInstance,
} from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import { buildElement, installKeepAlive, islandElement } from "../context.ts"
import { collectingIslands, islandsSettled, renderSettled } from "../island-html.ts"
import * as keepAlive from "../keepalive.ts"
import { lazyModules } from "../lazy-hydration.ts"

installKeepAlive(keepAlive)

;(options as { errorBoundaries?: boolean }).errorBoundaries = true

export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  return renderInPasses<RenderResult>({
    app: ctx.app,
    head: ctx.head,
    render: async (head) => {
      await lazyModules()
      const element = buildElement({ ...ctx, head })
      if (!ctx.stream) {
        const pending: Promise<void>[] = []
        const body = collectingIslands(pending, () => renderToString(element))
        await islandsSettled(ctx.app, pending)
        return { body }
      }
      const pending: Promise<void>[] = []
      const stream = collectingIslands(pending, () =>
        renderToReadableStream(element, ctx.nonce ? { nonce: ctx.nonce } : undefined),
      )
      stream.allReady.catch(() => {})
      if (pending.length) {
        await islandsSettled(ctx.app, pending)
        return { body: stream }
      }
      return { body: await afterShell(stream, (error) => void publicError(ctx.app, error)) }
    },
    drop: ({ body }) => void (typeof body === "string" ? undefined : body.cancel()),
  })
}

/** `component` as a root of its own, with each island inside it rendered in place. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string }> {
  // `renderIsland` calls this inside the page's synchronous render, whose renderer state a nested render would overwrite.
  await Promise.resolve()
  await lazyModules()
  return { html: await renderSettled(() => renderToString(islandElement(component, props, ctx))) }
}

/** The library rejects `allReady` on every render error and nothing awaits it, which is an unhandled rejection; the shell is read here so its throw reaches the caller. */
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

/** The server side of a client-only component renders nothing. */
export function clientComponent(): () => ComponentChild {
  return () => null
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(
  name: string,
  component: ComponentType<Record<string, unknown>>,
): (props: Record<string, unknown>) => ComponentChild {
  function ServerComponent(props: Record<string, unknown>): ComponentChild {
    const uid = useId()
    serverComponentProps(name, props, props.children !== undefined)
    return h("hamur-component", { name, uid, ...serverComponentAttributes(name) }, h(component, props))
  }
  ServerComponent.displayName = `${name}.server`
  return ServerComponent
}
