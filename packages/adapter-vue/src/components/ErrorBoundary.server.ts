import { Fragment, createTextVNode, h, isVNode } from "vue"
import { type AppContext, type State } from "hamur/app"
import { publicError } from "hamur/adapter"
import type { ComponentInternalInstance, VNode } from "vue"
import { ssrRenderSlot, ssrRenderSlotInner, ssrRenderVNode } from "vue/server-renderer"
import type { ErrorBoundaryFallbackProps } from "hamur/adapter"
import { AppKey } from "../context.ts"

interface BoundaryState {
  key: string
  state: State | null
  failed: boolean
  error: unknown
  reset: () => void
}

export async function flatten(item: unknown): Promise<string> {
  if (typeof item === "string") return item
  if (Array.isArray(item)) {
    let out = ""
    for (const part of item) out += await flatten(part)
    return out
  }
  return flatten(await (item as Promise<unknown>))
}

export function toVNode(value: unknown): VNode {
  if (isVNode(value)) return value
  return Array.isArray(value) ? h(Fragment, null, value) : createTextVNode(String(value ?? ""))
}

const remember = ({ state, key }: BoundaryState, error: unknown) => {
  if (error instanceof Error) state?.set(key, { name: error.name, message: error.message })
}

/**
 * Vue's server renderer writes output as it goes, so the slot is rendered into a buffer and kept only if nothing in it failed.
 * A failed boundary is written under its id to the app state, which the payload carries to the client.
 * The client then starts in the fallback while it hydrates (the markup matches) instead of rendering the child again.
 */
export function ssrRender(
  _ctx: unknown,
  push: (item: unknown) => void,
  instance: ComponentInternalInstance,
  _attrs: unknown,
  props: { fallback?: (props: ErrorBoundaryFallbackProps) => unknown },
  state: BoundaryState,
): void {
  const items: unknown[] = []
  ssrRenderSlotInner(instance.slots, "default", {}, null, (item) => items.push(item), instance)
  push(
    (async () => {
      const html = await flatten(items).catch((error: unknown) => {
        state.error = error
        state.failed = true
      })
      if (!state.failed) return `<!--[-->${html}<!--]-->`
      const app: AppContext | undefined = instance.appContext.provides[AppKey as symbol]
      if (app) state.error = publicError(app, state.error)
      remember(state, state.error)
      const buffer: unknown[] = []
      const out = (item: unknown) => buffer.push(item)
      const slotProps = { error: state.error, reset: state.reset }
      if (props.fallback) ssrRenderVNode(out, toVNode(props.fallback(slotProps)), instance)
      else ssrRenderSlot(instance.slots, "fallback", slotProps, null, out, instance)
      return flatten(buffer)
    })(),
  )
}
