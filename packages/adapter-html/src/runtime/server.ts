import { DiagnosticError, renderInPasses, serverComponentProps, setAdapterInstance } from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import { renderTree, type DeferredPart } from "../context.ts"
import { inIslandRoot } from "../island.ts"
import { collectingIslands, islandsSettled, renderSettled } from "../island-html.ts"
import { lazyModules } from "../lazy-hydration.ts"
import { isPage, serverComponentHTML, serverComponentId } from "../server-component.ts"

export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  return renderInPasses<RenderResult>({
    app: ctx.app,
    head: ctx.head,
    render: async (head) => {
      await lazyModules()
      const deferred: DeferredPart[] = []
      const pending: Promise<void>[] = []
      const body = collectingIslands(pending, () => renderTree({ ...ctx, head }, undefined, false, { deferred }))
      await islandsSettled(ctx.app, pending)
      return deferred.length ? { body, deferred } : { body }
    },
  })
}

/** `component` rendered with `props`: a function returning a string, or an object whose `render` is one. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx?: ComponentRenderContext,
): Promise<{ html: string }> {
  const render = typeof component === "function" ? component : (component as { render?: unknown } | null)?.render
  if (typeof render !== "function")
    throw new DiagnosticError(
      "HAMUR_E4503",
      "renderComponent of the html adapter takes a function returning a string, or an object with a render function",
    )
  const html = await renderSettled(() => {
    const out: unknown = inIslandRoot(ctx, () => render.call(component, props))
    if (typeof out !== "string")
      throw new DiagnosticError(
        "HAMUR_E4502",
        "renderComponent of the html adapter: the component must return a string",
      )
    return out
  })
  return { html }
}

/** The server side of a server-only component: its string inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(
  name: string,
  component: (props: Record<string, unknown>) => string,
): (props?: Record<string, unknown>) => string {
  return (props = {}) => {
    const text = isPage(name) ? "" : serverComponentProps(name, props)
    const output = component(props)
    if (typeof output !== "string") throw new DiagnosticError("HAMUR_E4502", `"${name}" must return a string`)
    return serverComponentHTML(name, serverComponentId(name, text), output)
  }
}
