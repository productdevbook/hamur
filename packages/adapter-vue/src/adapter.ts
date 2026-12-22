import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { clientComponentModule, serverComponentModule } from "hamur/adapter/build"
import { vueIslandUses } from "./island-only.ts"
import { vueFeatureFlags, vueHydrationPlugin, vuePlugin } from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"
import { mdx } from "./mdx-page.ts"

export default defineAdapter({
  name: "vue",
  contract: ADAPTER_CONTRACT,
  extensions: [".vue"],
  clientEntry: "@hamur/adapter-vue/runtime/client",
  serverEntry: "@hamur/adapter-vue/runtime/server",
  keepAliveOutlet: "@hamur/adapter-vue/runtime/keepalive",
  islandEntry: "@hamur/adapter-vue/runtime/island",
  islandUses: vueIslandUses,
  plugins: (ctx) => [vuePlugin(ctx)],
  transforms: (ctx) => (ctx.dev ? [vueFeatureFlags(), ...(ctx.target === "client" ? [vueHydrationPlugin()] : [])] : []),
  errorPage: "@hamur/adapter-vue/error-page",
  peers: ["vue"],
  stream: false,
  trustedTypesPolicies: ["vue"],
  svgComponent,
  markdownComponent,
  mdx,
  serverComponent: { module: (component) => serverComponentModule(component, "@hamur/adapter-vue/runtime/component") },
  clientComponent: {
    module: (component) =>
      clientComponentModule(
        component,
        component.target === "client" ? "@hamur/adapter-vue/runtime/component" : "@hamur/adapter-vue/runtime",
      ),
  },
})
