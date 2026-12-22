import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { clientComponentModule, onlyIslandUses, serverComponentModule } from "hamur/adapter/build"
import {
  reactCompilerDevTransform,
  reactCompilerPlugin,
  reactHydrationPlugin,
  reactLocatorPlugin,
  reactPlugin,
} from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"
import { mdx } from "./mdx-page.ts"

export default defineAdapter({
  name: "react",
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx", ".jsx"],
  clientEntry: "@hamur/adapter-react/runtime/client",
  serverEntry: "@hamur/adapter-react/runtime/server",
  keepAliveOutlet: "@hamur/adapter-react/runtime/keepalive",
  islandEntry: "@hamur/adapter-react/runtime/island",
  shells: true,
  islandUses: (source, _file, bindings) =>
    onlyIslandUses(source, { adapter: "@hamur/adapter-react", syntax: "markup", bindings }),
  plugins: (ctx) => (ctx.reactCompiler && !(ctx.dev && ctx.target === "client") ? [reactCompilerPlugin(ctx)] : []),
  transforms: (ctx) =>
    ctx.dev
      ? [
          reactLocatorPlugin(ctx),
          ...(ctx.target === "client"
            ? [...(ctx.reactCompiler ? [reactCompilerDevTransform()] : []), reactHydrationPlugin()]
            : []),
        ]
      : [reactPlugin(ctx)],
  jsx: { runtime: "automatic", importSource: "react" },
  errorPage: "@hamur/adapter-react/error-page",
  peers: ["react", "react-dom"],
  svgComponent,
  markdownComponent,
  mdx,
  serverComponent: {
    module: (component) => serverComponentModule(component, "@hamur/adapter-react/runtime/component"),
  },
  clientComponent: {
    module: (component) =>
      clientComponentModule(
        component,
        component.target === "client" ? "@hamur/adapter-react/runtime/component" : "@hamur/adapter-react/runtime",
      ),
  },
})
