import type { ComponentInternalInstance } from "vue"
import { ssrRenderSlot, ssrRenderSlotInner } from "vue/server-renderer"
import { clientFallback } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { AppKey } from "../context.ts"
import { flatten } from "./ErrorBoundary.server.ts"

interface FallbackState {
  id: string
  caught: { error?: unknown; failed: boolean }
}

/**
 * Vue's server renderer writes output as it goes, so the slot is rendered into a buffer and kept only if nothing in it failed.
 * A failed boundary writes its `fallback` slot and records its id for `payload.clientFallback`; the client hydrates the fallback,
 * then renders the children.
 */
export function ssrRender(
  _ctx: unknown,
  push: (item: unknown) => void,
  instance: ComponentInternalInstance,
  _attrs: unknown,
  props: { onSsrError?: (error: unknown) => unknown },
  state: FallbackState,
): void {
  const items: unknown[] = []
  ssrRenderSlotInner(instance.slots, "default", {}, null, (item) => items.push(item), instance)
  push(
    (async () => {
      let thrown: { error: unknown } | undefined
      const html = await flatten(items).catch((error: unknown) => void (thrown = { error }))
      if (state.caught.failed) thrown = { error: state.caught.error }
      if (!thrown) return `<!--[-->${html}<!--]-->`
      const app: AppContext | undefined = instance.appContext.provides[AppKey as symbol]
      if (app) clientFallback(app, state.id, thrown.error, props.onSsrError)
      const buffer: unknown[] = []
      ssrRenderSlot(instance.slots, "fallback", {}, null, (item) => buffer.push(item), instance)
      return flatten(buffer)
    })(),
  )
}
