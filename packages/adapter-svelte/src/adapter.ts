import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { clientComponentModule, serverComponentModule } from "hamur/adapter/build"
import { svelteIslandUses } from "./island-only.ts"
import { svelteEsmEnv, svelteHydrationPlugin, sveltePlugin } from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"

export default defineAdapter({
  name: "svelte",
  contract: ADAPTER_CONTRACT,
  extensions: [".svelte"],
  clientEntry: "@hamur/adapter-svelte/runtime/client",
  serverEntry: "@hamur/adapter-svelte/runtime/server",
  keepAliveOutlet: "@hamur/adapter-svelte/runtime/keepalive",
  islandEntry: "@hamur/adapter-svelte/runtime/island",
  islandUses: svelteIslandUses,
  errorPage: "@hamur/adapter-svelte/error-page",
  plugins: (ctx) => [sveltePlugin(ctx)],
  transforms: (ctx) => (ctx.target !== "client" ? [] : ctx.dev ? [svelteHydrationPlugin()] : [svelteEsmEnv()]),
  peers: ["svelte"],
  trustedTypesPolicies: ["svelte-trusted-html"],
  svgComponent,
  markdownComponent,
  serverComponent: {
    module: (component) => serverComponentModule(component, "@hamur/adapter-svelte/runtime/component"),
  },
  clientComponent: {
    module: (component) =>
      clientComponentModule(
        component,
        component.target === "client" ? "@hamur/adapter-svelte/runtime/component" : "@hamur/adapter-svelte/runtime",
      ),
  },
})
