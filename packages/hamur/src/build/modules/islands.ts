import type { VirtualModuleSpec } from "../vfs.ts"
import { islandsRuntimeModule } from "../islands.ts"

export default {
  id: "#hamur/islands",
  source: (hamur) => {
    const { options, adapter } = hamur
    const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)
    const islandEntry = options.experimental.islands ? adapter.islandEntry : undefined
    if (!islandEntry) return
    return () => islandsRuntimeModule(hamur, resolveFromRoot(islandEntry))
  },
} satisfies VirtualModuleSpec
