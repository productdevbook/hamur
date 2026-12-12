import type { VirtualModuleSpec } from "../vfs.ts"
import { serverEntrySource } from "./server-entry.ts"

export default {
  id: "#hamur/server-entry-edge",
  source: (hamur) => () => serverEntrySource(hamur, true),
} satisfies VirtualModuleSpec
