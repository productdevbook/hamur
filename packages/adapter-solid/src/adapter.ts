import { readFileSync } from "node:fs"
import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { clientComponentModule, onlyIslandUses, serverComponentModule } from "hamur/adapter/build"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E4301 } from "./diagnostics/HAMUR_E4301.ts"
import { solidDevBuild, solidHydrationPlugin, solidPlugin, solidShim } from "./plugin.ts"
import { svgComponent } from "./svg.ts"
import { markdownComponent } from "./markdown-page.ts"
import { mdx } from "./mdx-page.ts"

/** The core's peer check only asks that each peer resolves, so a `solid-js` 1 left in the app would fail late inside the compiler. */
export function assertSolid2(rootDir: string): void {
  const { version } = JSON.parse(readFileSync(Bun.resolveSync("solid-js/package.json", rootDir), "utf8")) as {
    version: string
  }
  if (version.split(".")[0] === "2") return
  throw new DiagnosticError(HAMUR_E4301, { version, rootDir })
}

export default defineAdapter({
  name: "solid",
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx", ".jsx"],
  clientEntry: "@hamur/adapter-solid/runtime/client",
  serverEntry: "@hamur/adapter-solid/runtime/server",
  keepAliveOutlet: "@hamur/adapter-solid/runtime/keepalive",
  islandEntry: "@hamur/adapter-solid/runtime/island",
  islandUses: (source, _file, bindings) =>
    onlyIslandUses(source, { adapter: "@hamur/adapter-solid", syntax: "markup", bindings }),
  errorPage: "@hamur/adapter-solid/error-page",
  plugins: (ctx) => {
    assertSolid2(ctx.rootDir)
    return ctx.dev && ctx.hmr && ctx.target === "client" ? [solidShim(ctx)] : []
  },
  transforms: (ctx) => [
    solidPlugin(ctx),
    ...(ctx.dev && ctx.target === "client" ? [solidDevBuild(ctx), solidHydrationPlugin()] : []),
  ],
  peers: ["solid-js", "@solidjs/web", "@solidjs/babel-plugin", "@babel/core", "@babel/preset-typescript"],
  trustedTypesPolicies: ["solid-trusted-html"],
  svgComponent,
  markdownComponent,
  mdx,
  serverComponent: {
    module: (component) => serverComponentModule(component, "@hamur/adapter-solid/runtime/component"),
  },
  clientComponent: {
    module: (component) =>
      clientComponentModule(
        component,
        component.target === "client" ? "@hamur/adapter-solid/runtime/component" : "@hamur/adapter-solid/runtime",
      ),
  },
})
