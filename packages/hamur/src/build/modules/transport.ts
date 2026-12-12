import type { VirtualModuleSpec } from "../vfs.ts"
import { transportModule } from "../transport.ts"

export default {
  id: "#hamur/transport",
  source: (hamur) => () => transportModule(hamur),
} satisfies VirtualModuleSpec
