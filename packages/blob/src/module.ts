import { defineModule } from "hamur/kit"
import { setupBlob } from "./build/setup.ts"
import { resolveOptions } from "./options.ts"
import type { BlobConfig } from "./types.ts"

export default defineModule<BlobConfig>({
  meta: { name: "blob", configKey: "blob" },
  setup(input, hamur) {
    setupBlob(resolveOptions(input), hamur)
  },
})
