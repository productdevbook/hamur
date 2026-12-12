import type { VirtualModuleSpec } from "../vfs.ts"
import { errorPageFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/error-page",
  source: (hamur) => {
    const { options, adapter } = hamur
    const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)
    return async () => {
      const file = (await errorPageFile(hamur)) ?? (adapter.errorPage && resolveFromRoot(adapter.errorPage))
      return file ? `export { default } from ${q(file)};\n` : "export default undefined;\n"
    }
  },
} satisfies VirtualModuleSpec
