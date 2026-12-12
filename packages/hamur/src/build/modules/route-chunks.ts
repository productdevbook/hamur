import type { VirtualModuleSpec } from "../vfs.ts"
import { source, routeValues } from "../route-values.ts"

export default {
  id: "#hamur/route-chunks",
  source: (hamur) => {
    const { options } = hamur
    return () => `export default ${source(routeValues(hamur, hamur.routes, "client", options.rootDir))};\n`
  },
} satisfies VirtualModuleSpec
