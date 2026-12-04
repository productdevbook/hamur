import type { ClientContext } from "hamur/adapter"
import type { HtmlComponent } from "../context.ts"

interface Slot {
  impl: HtmlComponent
  wrapper: HtmlComponent
}

const slots = new Map<string, Slot>()
let last: { ctx: ClientContext; repaint(ctx: ClientContext): void } | undefined

/** Called by the client entry on every hydrate, mount and update, so `rerender` knows the context on screen. */
export function track(ctx: ClientContext, repaint: (ctx: ClientContext) => void): void {
  last = { ctx, repaint }
}

/** Paints the last context again after a page, layout or app module was re-evaluated; a throw reloads the document. */
export function rerender(): void {
  if (!last) return location.reload()
  try {
    last.repaint(last.ctx)
  } catch (error) {
    console.error(error)
    location.reload()
  }
}

/** The module's default export under a stable identity: importers and the render tree keep calling the latest implementation. */
export function hot(id: string, impl: HtmlComponent): HtmlComponent {
  if (typeof impl !== "function") return impl
  let slot = slots.get(id)
  if (!slot) {
    const created: Slot = { impl, wrapper: (props) => created.impl(props) }
    slots.set(id, (slot = created))
  }
  slot.impl = impl
  return slot.wrapper
}
