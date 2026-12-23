import type { VirtualModuleSpec } from "../vfs.ts"
import { discoversLazily, partitionRoutes } from "../route-manifest.ts"
import { serverBundles } from "../server-bundles.ts"
import { tableSource, routeValues } from "../route-values.ts"
import { notFoundShellMeta } from "../shell-meta.ts"

const q = JSON.stringify

export default {
  id: "#hamur/routes",
  source: (hamur) => {
    const { options } = hamur
    return (target) => {
      const routes =
        target === "client" && discoversLazily(hamur)
          ? partitionRoutes(hamur.routes, options.app.caseSensitive).entry
          : hamur.routes
      const bundles = target === "server" ? serverBundles(hamur) : undefined
      const load = hamur.notFound ? `() => import(${q(hamur.notFound)})` : "undefined"
      const shellMeta = target === "server" ? notFoundShellMeta(hamur) : undefined
      const readParams = hamur.notFound ? hamur.notFoundReadParams : undefined
      const facts = Object.entries({ shellMeta, readParams }).flatMap(([name, value]) =>
        value ? [`${name}: ${q(value)}`] : [],
      )
      const notFound = facts.length ? `Object.assign(${load}, { ${facts.join(", ")} })` : load
      const table = tableSource(
        hamur,
        "default",
        routeValues(hamur, routes, target, options.rootDir, undefined, bundles),
      )
      return `${table}export const notFound = ${notFound};\nexport const notFoundHydrate = ${hamur.notFound ? q(hamur.notFoundHydrate) : "undefined"};\n`
    }
  },
} satisfies VirtualModuleSpec
