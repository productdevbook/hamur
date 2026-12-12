import type { VirtualModuleSpec } from "../vfs.ts"
import { markdownComponentsModule } from "../markdown-pages.ts"

export default {
  id: "#hamur/markdown-components",
  source: (hamur) => () => markdownComponentsModule(hamur),
} satisfies VirtualModuleSpec
