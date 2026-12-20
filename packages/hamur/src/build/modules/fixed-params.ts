import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { join } from "node:path"
import type { DevEntriesRoute } from "../../dev/fixed-params.ts"
import { entryParents, paramsOf } from "../entries.ts"
import { FIXED_PARAMS_PLACEHOLDER } from "../fixed-params.ts"
import { flattenRoutes, shownFile } from "../module-parts.ts"

const q = JSON.stringify

/** The pages with `entries`, which `hamur dev` runs when a request needs the sets; none when every page renders any value. */
function devEntriesRoutes(hamur: HamurContext): DevEntriesRoute[] {
  const found = [...entryParents(hamur.routes, undefined)]
  if (!found.some(([route]) => route.fixedParams)) return []
  return found.map(([route, above]) => ({
    name: route.name,
    names: paramsOf(route.path).map((param) => param.name),
    file: shownFile(hamur.options.rootDir, route.loader!),
    ...(route.fixedParams ? { fixed: true as const } : {}),
    ...(above ? { above: above.name } : {}),
  }))
}

/** `#hamur/fixed-params` (server): route name to the param sets of a `dynamicParams = false` page; the build replaces the placeholder once the prerender has run the entries. In `hamur dev`, the list of `devEntriesRoutes`. */
function fixedParamsModule(hamur: HamurContext): string {
  if (hamur.options.dev) return `export default ${q(devEntriesRoutes(hamur))};\n`
  if (!flattenRoutes(hamur.routes).some((route) => route.fixedParams)) return "export default {};\n"
  return [
    `import { fixedParamsFrom } from ${q(join(import.meta.dir, "../../shared/fixed-params.ts"))};`,
    `export default fixedParamsFrom(${q(FIXED_PARAMS_PLACEHOLDER)});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/fixed-params",
  source: (hamur) => () => fixedParamsModule(hamur),
} satisfies VirtualModuleSpec
