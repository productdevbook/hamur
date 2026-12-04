import type { ComponentInternalInstance } from "vue"
import { ssrRenderSlotInner, ssrRenderVNode } from "vue/server-renderer"
import { flatten, toVNode } from "./components/ErrorBoundary.server.ts"
import { caught } from "./route-boundary.ts"

/** Vue's server renderer writes output as it goes, so the slot is rendered into a buffer and kept only if nothing in it failed. */
export function ssrRender(
  _ctx: unknown,
  push: (item: unknown) => void,
  instance: ComponentInternalInstance,
  _attrs: unknown,
  props: { fallback: (error: unknown) => unknown },
): void {
  const items: unknown[] = []
  ssrRenderSlotInner(instance.slots, "default", {}, null, (item) => items.push(item), instance)
  push(
    (async () => {
      let failure: { error: unknown } | undefined
      const html = await flatten(items).catch((error: unknown) => {
        failure = { error }
      })
      failure ??= caught.get(instance)
      if (!failure) return `<!--[-->${html}<!--]-->`
      const buffer: unknown[] = []
      ssrRenderVNode((item) => buffer.push(item), toVNode(props.fallback(failure.error)), instance)
      return flatten(buffer)
    })(),
  )
}
