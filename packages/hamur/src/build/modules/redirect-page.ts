import type { VirtualModuleSpec } from "../vfs.ts"
import { redirectPageFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/redirect-page",
  source: (hamur) => () => {
    const file = redirectPageFile(hamur)
    return file ? `export { default } from ${q(file)};\n` : "export default undefined;\n"
  },
} satisfies VirtualModuleSpec
