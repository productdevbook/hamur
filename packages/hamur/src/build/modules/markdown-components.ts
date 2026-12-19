import type { VirtualModuleSpec } from "../vfs.ts"
import { markdownComponentsModule } from "../markdown-pages.ts"

export default {
  id: "#hamur/markdown-components",
  source: (hamur) => (target) => markdownComponentsModule(hamur, target),
} satisfies VirtualModuleSpec
