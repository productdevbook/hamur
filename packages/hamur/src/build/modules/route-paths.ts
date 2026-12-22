import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { addedParams, hasOptionalChild } from "../../app/routes.ts"
import type { RoutePath } from "../../app/route-paths.ts"
import type { RouteRecord } from "../../scan/types.ts"

const q = JSON.stringify

const APP_ROUTE_PATHS = join(import.meta.dir, "../../app/route-paths.ts")

function pathRecords(routes: RouteRecord[], above: RouteRecord[] = []): RoutePath[] {
  return routes.flatMap((route) => {
    const chain = [...above, route]
    const params = addedParams(chain, route.path)
    const record: RoutePath = {
      name: route.name,
      path: route.path,
      ...(route.matchers ? { matchers: route.matchers } : {}),
      ...(params ? { params } : {}),
      ...(hasOptionalChild(route) ? { optionalChild: true as const } : {}),
    }
    return [...(route.pathless ? [] : [record]), ...pathRecords(route.children, chain)]
  })
}

/** `#hamur/route-paths` (both targets): every route's name and pattern; importing it hands them to `resolveRoute` and `matchRoute`. */
function routePathsModule(hamur: HamurContext): string {
  return [
    `import { setRoutePaths } from ${q(APP_ROUTE_PATHS)};`,
    `const paths = ${q(pathRecords(hamur.routes))};`,
    "setRoutePaths(paths);",
    "export default paths;",
    "",
  ].join("\n")
}

export default {
  id: "#hamur/route-paths",
  source: (hamur) => () => routePathsModule(hamur),
} satisfies VirtualModuleSpec
