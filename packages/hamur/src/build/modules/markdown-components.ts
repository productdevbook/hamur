import type { VirtualModuleSpec } from "../vfs.ts"
import { DOCUMENT_LIST, markdownComponentsModule } from "../markdown-pages.ts"

export default {
  id: DOCUMENT_LIST,
  source: (hamur) => (target, _module, build) => markdownComponentsModule(hamur, target, build),
} satisfies VirtualModuleSpec
