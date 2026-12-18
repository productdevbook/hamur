import type { VirtualModuleSpec } from "../vfs.ts"
import { kitState } from "../../kit/context.ts"

export default {
  id: "#hamur/tenant-source",
  source: (hamur) => {
    const added = kitState(hamur).tenantSource
    if (!added) return
    return () => `export { default } from ${JSON.stringify(added.file)};\n`
  },
} satisfies VirtualModuleSpec
