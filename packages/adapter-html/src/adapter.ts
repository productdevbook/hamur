import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { onlyIslandUses, serverComponentModule } from "hamur/adapter/build"
import { htmlHydrationPlugin, htmlPlugin, htmlProductionPlugin } from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"

export default defineAdapter({
  name: "html",
  contract: ADAPTER_CONTRACT,
  extensions: [".ts", ".js"],
  clientEntry: "@hamur/adapter-html/runtime/client",
  serverEntry: "@hamur/adapter-html/runtime/server",
  islandEntry: "@hamur/adapter-html/runtime/island",
  islandApp: false,
  islandUses: (source, _file, bindings) =>
    onlyIslandUses(source, { adapter: "@hamur/adapter-html", syntax: "call", bindings }),
  transforms: (ctx) =>
    ctx.dev
      ? ctx.target === "client"
        ? [...(ctx.hmr ? [htmlPlugin(ctx)] : []), htmlHydrationPlugin()]
        : []
      : [htmlProductionPlugin(ctx)],
  errorPage: "@hamur/adapter-html/error-page",
  peers: [],
  svgComponent,
  markdownComponent,
  serverComponent: { module: (component) => serverComponentModule(component, "@hamur/adapter-html/runtime/component") },
})
