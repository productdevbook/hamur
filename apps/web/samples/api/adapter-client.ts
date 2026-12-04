import type { AdapterClientEntry, ClientContext } from "hamur/adapter"

const log = (name: string, ctx: ClientContext) => console.log(name, ctx.route.fullPath, ctx.tree.components.length)

export const entry: AdapterClientEntry = {
  hydrate: (ctx) => log("hydrate", ctx),
  mount: (ctx) => log("mount", ctx),
  update: (ctx) => log("update", ctx),
}
