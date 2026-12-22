import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { clientComponentModule, onlyIslandUses, serverComponentModule } from "hamur/adapter/build"
import {
  preactDebugPlugin,
  preactHydrationPlugin,
  preactLocatorPlugin,
  preactPlugin,
  preactProductionPlugin,
} from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"
import { mdx } from "./mdx-page.ts"

export default defineAdapter({
  name: "preact",
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx", ".jsx"],
  clientEntry: "@hamur/adapter-preact/runtime/client",
  serverEntry: "@hamur/adapter-preact/runtime/server",
  keepAliveOutlet: "@hamur/adapter-preact/runtime/keepalive",
  islandEntry: "@hamur/adapter-preact/runtime/island",
  islandUses: (source, _file, bindings) =>
    onlyIslandUses(source, { adapter: "@hamur/adapter-preact", syntax: "markup", bindings }),
  transforms: (ctx) =>
    ctx.dev
      ? [
          preactLocatorPlugin(ctx),
          ...(ctx.target === "client" ? [preactPlugin(ctx), preactHydrationPlugin(), preactDebugPlugin()] : []),
        ]
      : [preactProductionPlugin(ctx)],
  jsx: { runtime: "automatic", importSource: "preact" },
  errorPage: "@hamur/adapter-preact/error-page",
  peers: ["preact", "preact-render-to-string"],
  svgComponent,
  markdownComponent,
  mdx,
  serverComponent: {
    module: (component) => serverComponentModule(component, "@hamur/adapter-preact/runtime/component"),
  },
  clientComponent: {
    module: (component) =>
      clientComponentModule(
        component,
        component.target === "client" ? "@hamur/adapter-preact/runtime/component" : "@hamur/adapter-preact/runtime",
      ),
  },
})
