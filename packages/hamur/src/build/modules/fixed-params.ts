import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { join } from "node:path"
import { FIXED_PARAMS_PLACEHOLDER } from "../fixed-params.ts"
import { flattenRoutes } from "../module-parts.ts"

const q = JSON.stringify

/** `#hamur/fixed-params` (server): route name to the param sets of a `dynamicParams = false` page; the build replaces the placeholder once the prerender has run the entries. */
function fixedParamsModule(hamur: HamurContext): string {
  if (hamur.options.dev || !flattenRoutes(hamur.routes).some((route) => route.fixedParams))
    return "export default {};\n"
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
