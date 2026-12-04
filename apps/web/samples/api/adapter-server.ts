import type { AdapterServerEntry, RenderContext, RenderResult, RenderTree } from "hamur/adapter"

const text = (tree: RenderTree) => tree.components.map((entry) => entry.id).join(" > ")

export const entry: AdapterServerEntry = {
  async render(ctx: RenderContext): Promise<RenderResult> {
    return { body: `<main>${text(ctx.tree)}</main>`, head: ctx.stream ? undefined : "" }
  },
}
