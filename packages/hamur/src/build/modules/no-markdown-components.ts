import type { VirtualModuleSpec } from "../vfs.ts"
import { NO_DOCUMENT_LIST } from "../markdown-pages.ts"

export default {
  id: NO_DOCUMENT_LIST,
  source: (hamur) => (hamur.islandLibraries?.length ? "export default Object.freeze({});\n" : undefined),
} satisfies VirtualModuleSpec
