import type { VirtualModuleSpec } from "../vfs.ts"
import { COMPONENT_CHUNKS, componentChunksModule } from "../markdown-pages.ts"

export default {
  id: COMPONENT_CHUNKS,
  source: (hamur) => (_target, _module, build) => componentChunksModule(hamur, build),
} satisfies VirtualModuleSpec
