import type { VirtualModuleSpec } from "../vfs.ts"
import { tasksModule } from "../tasks.ts"

export default {
  id: "#hamur/tasks",
  source: (hamur) => (target) => tasksModule(hamur, target),
} satisfies VirtualModuleSpec
