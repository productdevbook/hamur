import { join } from "node:path"
import { addBunPlugin, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import type { LoadedContentConfig } from "../types.ts"
import { dbCollections } from "./db.ts"

/** `#hamur/content/live`: every collection name, and the live collections read from `content.config.ts` itself. */
export function liveModule(configFile: string, config: LoadedContentConfig): string {
  const live = Object.keys(config.live)
  const names = JSON.stringify([...Object.keys(config.collections), ...live])
  if (!live.length) return [`export const names = ${names};`, "export default {};", ""].join("\n")
  return [
    `import config from ${JSON.stringify(configFile)};`,
    "",
    `export const names = ${names};`,
    "export default {",
    ...live.map((name) => `  ${JSON.stringify(name)}: config.collections[${JSON.stringify(name)}],`),
    "};",
    "",
  ].join("\n")
}

/**
 * The live loaders reach the server bundle through `#hamur/content/live`, which imports `content.config.ts`; so do the schemas of
 * the collections with `store: "db"`, which a save of their rows is validated with.
 */
export function setupLive(config: LoadedContentConfig, hamur: HamurContext): void {
  addTemplate({
    filename: "content/live",
    getContents: (_hamur, module) =>
      liveModule(module.importPath(join(hamur.options.rootDir, "content.config.ts")), config),
  })
  if (!Object.keys(config.live).length && !dbCollections(config).length) return
  const definers = createResolver(import.meta.url).resolve("../server-config.ts")
  // The root export is the module and imports the build; a bundle that holds content.config.ts gets its definers only.
  addBunPlugin({
    name: "hamur-content-config",
    setup: (build) => void build.onResolve({ filter: /^@hamur\/content$/ }, () => ({ path: definers })),
  })
}
