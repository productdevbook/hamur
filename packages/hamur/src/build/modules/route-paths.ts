import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { hasOptionalChild } from "../../app/routes.ts"
import { flattenRoutes } from "../module-parts.ts"

const q = JSON.stringify

const APP_ROUTE_PATHS = join(import.meta.dir, "../../app/route-paths.ts")

/** `#hamur/route-paths` (both targets): every route's name and pattern; importing it hands them to `resolveRoute` and `matchRoute`. */
function routePathsModule(hamur: HamurContext): string {
  const records = flattenRoutes(hamur.routes)
    .filter((route) => !route.pathless)
    .map((route) => ({
      name: route.name,
      path: route.path,
      ...(route.aliases?.length ? { aliases: route.aliases } : {}),
      ...(route.matchers ? { matchers: route.matchers } : {}),
      ...(hasOptionalChild(route) ? { optionalChild: true } : {}),
    }))
  return [
    `import { setRoutePaths } from ${q(APP_ROUTE_PATHS)};`,
    `const paths = ${q(records)};`,
    "setRoutePaths(paths);",
    "export default paths;",
    "",
  ].join("\n")
}

export default {
  id: "#hamur/route-paths",
  source: (hamur) => () => routePathsModule(hamur),
} satisfies VirtualModuleSpec
