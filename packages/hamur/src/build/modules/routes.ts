import type { VirtualModuleSpec } from "../vfs.ts"
import { discoversLazily, partitionRoutes } from "../route-manifest.ts"
import { serverBundles } from "../server-bundles.ts"
import { source, routeValues } from "../route-values.ts"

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
      return `export default ${source(routeValues(hamur, routes, target, options.rootDir, undefined, bundles))};\nexport const notFound = ${hamur.notFound ? `() => import(${q(hamur.notFound)})` : "undefined"};\nexport const notFoundHydrate = ${hamur.notFound ? q(hamur.notFoundHydrate) : "undefined"};\n`
    }
  },
} satisfies VirtualModuleSpec
