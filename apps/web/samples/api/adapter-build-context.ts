import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import type { AdapterBuildContext, ResolvedRoute } from "hamur/adapter"

const label = (ctx: AdapterBuildContext) =>
  `${ctx.target}${ctx.dev ? " dev" : ""}${ctx.hmr ? " hmr" : ""} ${ctx.rootDir}`

const files = new WeakMap<object, Set<string>>()

export function filesForBuild(ctx: AdapterBuildContext) {
  if (!ctx.serverBuild) return new Set<string>()
  let seen = files.get(ctx.serverBuild)
  if (!seen) files.set(ctx.serverBuild, (seen = new Set<string>()))
  return seen
}

export default defineAdapter({
  name: "demo",
  contract: ADAPTER_CONTRACT,
  extensions: [".demo"],
  clientEntry: "@hamur/adapter-demo/runtime/client",
  serverEntry: "@hamur/adapter-demo/runtime/server",
  peers: [],
  plugins: (ctx) => [{ name: label(ctx), setup() {} }],
})

export const path = (route: ResolvedRoute) => route.matched.map((record) => record.path).join(" ")
