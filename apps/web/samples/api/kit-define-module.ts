import { defineModule } from "hamur/kit"
import type { HamurModule, ModuleMeta } from "hamur/kit"

const meta: ModuleMeta = { name: "analytics", configKey: "analytics" }

const analytics: HamurModule<{ id: string }> = {
  meta,
  defaults: { id: "" },
  setup(options, hamur) {
    console.log(`analytics ${options.id} in ${hamur.options.rootDir}`)
  },
}

export default defineModule(analytics)
