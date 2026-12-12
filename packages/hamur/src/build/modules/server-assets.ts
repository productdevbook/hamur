import type { VirtualModuleSpec } from "../vfs.ts"
import { serverAssetsModule } from "../server-assets.ts"

export default {
  id: "#hamur/server-assets",
  source: (hamur) => () => serverAssetsModule(hamur),
} satisfies VirtualModuleSpec
