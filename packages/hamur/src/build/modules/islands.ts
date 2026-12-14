import type { VirtualModuleSpec } from "../vfs.ts"
import { islandsRuntimeModule } from "../islands.ts"

export default {
  id: "#hamur/islands",
  source: (hamur) => {
    if (!hamur.options.islands || !hamur.adapter.islandEntry) return
    return () => islandsRuntimeModule(hamur)
  },
} satisfies VirtualModuleSpec
