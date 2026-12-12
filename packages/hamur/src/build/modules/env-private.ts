import { ENV_PRIVATE, privateModule } from "../env.ts"
import type { VirtualModuleSpec } from "../vfs.ts"

export default {
  id: ENV_PRIVATE,
  source: (hamur) => (target) =>
    target === "client" || !hamur.env ? "export {};\n" : privateModule(hamur.env, hamur.options.preset),
} satisfies VirtualModuleSpec
