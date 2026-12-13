import { addAppPlugin, addTemplate, createResolver, type HamurContext, type RouteRecord } from "hamur/kit"
import { resolveSchemaOrg } from "../schema/options.ts"
import type { SeoConfig } from "../types.ts"

const titlesOf = (routes: RouteRecord[]): Record<string, string> =>
  Object.fromEntries(
    routes.flatMap((route) => [
      ...(route.title === undefined ? [] : [[route.name, route.title]]),
      ...Object.entries(titlesOf(route.children)),
    ]),
  )

/** The `#hamur/seo/schema-org` template and the app plugin that writes the page's graph on both sides. */
export function setupSchemaOrg(value: SeoConfig["schemaOrg"], hamur: HamurContext): void {
  const { enabled, identity } = resolveSchemaOrg(value)
  const { baseURL, trailingSlash } = hamur.options.app
  addTemplate({
    filename: "seo/schema-org",
    getContents: (ctx) =>
      `export default ${JSON.stringify({ enabled, identity: identity ?? null, baseURL, trailingSlash, titles: titlesOf(ctx.routes) })};\n`,
  })
  const r = createResolver(import.meta.url)
  addAppPlugin({
    src: r.resolve("../runtime/schema-plugin.ts"),
    mode: "all",
    islands: { files: [r.resolve("../runtime/schema-store.ts")] },
  })
}
