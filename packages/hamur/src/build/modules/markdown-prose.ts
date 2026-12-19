import type { VirtualModuleSpec } from "../vfs.ts"
import { markdownProseModule } from "../markdown-pages.ts"

export default {
  id: "#hamur/markdown-prose",
  source: (hamur) => () => markdownProseModule(hamur),
} satisfies VirtualModuleSpec
