import { defineModule } from "hamur/kit"
import { setupPolar } from "./build/setup.ts"
import { resolveOptions } from "./options.ts"
import type { PolarConfig } from "./types.ts"

export default defineModule<PolarConfig>({
  meta: { name: "polar" },
  setup(input, hamur) {
    setupPolar(resolveOptions(input), hamur)
  },
})
