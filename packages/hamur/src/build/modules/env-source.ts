import { ENV_SOURCE, sourceModule } from "../env.ts"
import type { VirtualModuleSpec } from "../vfs.ts"

export default {
  id: ENV_SOURCE,
  source: (hamur) => (target) => (target === "client" ? "export {};\n" : sourceModule(hamur)),
} satisfies VirtualModuleSpec
