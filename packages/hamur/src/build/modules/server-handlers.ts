import type { VirtualModuleSpec } from "../vfs.ts"
import { functionTableModule, doorFiles, withoutAddress } from "../functions.ts"

export default {
  id: "#hamur/server-handlers",
  source: (hamur) => (target) =>
    target === "client" ? "export default new Map();\n" : functionTableModule(doorFiles(hamur), withoutAddress(hamur)),
} satisfies VirtualModuleSpec
