import type { VirtualModuleSpec } from "../vfs.ts"
import { AUTHZ_POLICIES_MODULE, authzModule } from "../authz.ts"

export default {
  id: AUTHZ_POLICIES_MODULE,
  source: (hamur) => (target) => authzModule(hamur, target),
} satisfies VirtualModuleSpec
