import { addRouteRules, addTemplate, createResolver, type HamurContext, type VirtualModule } from "hamur/kit"
import { APPLE_ORIGIN, ATPROTO_METADATA_ROUTE } from "../server/oauth/providers/catalog.ts"
import type { ResolvedAuthOptions } from "../types.ts"

const SERVER = "@hamur/auth/server"
const DNS_PRESETS = ["bun", "node", "vercel", "netlify"]
const DNS_MODULE = createResolver(import.meta.url).resolve("../server/oauth/atproto-dns.ts")

type ServerRoutes = HamurContext["serverRoutes"]

/** The `oauthAtproto` routes without a parameter: a parameter's URL cannot be a listed `redirect_uri`. */
const atprotoRoutes = (routes: ServerRoutes): ServerRoutes =>
  routes.filter(
    ({ path, fn }) =>
      fn.handlerImport?.from === SERVER && fn.handlerImport.name === "oauthAtproto" && !/[:*]/.test(path),
  )

export function keepAtprotoMetadata(routes: ServerRoutes): void {
  if (routes.some(({ fn }) => fn.handlerImport?.from === SERVER && fn.handlerImport.name === "oauthAtproto")) return
  for (let at = routes.length - 1; at >= 0; at--) {
    const { path, fn } = routes[at]!
    if (path === ATPROTO_METADATA_ROUTE && fn.export === "atprotoClientMetadata") routes.splice(at, 1)
  }
}

// Under hamur dev the server runs on Bun whatever the preset.
export function atprotoModule(hamur: HamurContext, module: VirtualModule): string {
  const dns = hamur.options.dev || DNS_PRESETS.includes(hamur.options.preset)
  const routes = atprotoRoutes(hamur.serverRoutes).map(
    ({ path, fn }) =>
      `  { path: ${JSON.stringify(path)}, load: () => import(${JSON.stringify(module.importPath(fn.file))}).then((module) => module[${JSON.stringify(fn.export)}]) },`,
  )
  return [
    dns
      ? `export { hostFetch } from ${JSON.stringify(module.importPath(DNS_MODULE))};`
      : "export const hostFetch = undefined;",
    routes.length ? `export const routes = [\n${routes.join("\n")}\n];` : "export const routes = [];",
    "",
  ].join("\n")
}

/** `auth.oauth` for the presets, Apple's origin on each `oauthApple` route without a parameter, and the AT Protocol metadata route and checks. */
export function setupOAuth(options: ResolvedAuthOptions, hamur: HamurContext): void {
  addTemplate({ filename: "auth/oauth", getContents: () => `export const oauth = ${JSON.stringify(options.oauth)};\n` })
  addTemplate({ filename: "auth/atproto", getContents: atprotoModule })
  hamur.hooks.hook("server:extend", (routes) => {
    keepAtprotoMetadata(routes)
    for (const { path, fn } of routes) {
      const helper = fn.handlerImport
      if (helper?.from !== SERVER || helper.name !== "oauthApple") continue
      // A parameter's rule key would be `*`, which would let Apple post to every sibling route.
      if (/[:*]/.test(path)) continue
      addRouteRules({ [path]: { originCheck: { allow: [APPLE_ORIGIN] } } })
    }
  })
}
