import { join } from "node:path"
import { addAdapter, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "adapter-dom" },
  setup() {
    addAdapter({ name: "dom", from: join(import.meta.dir, "adapter.ts") })
  },
})
