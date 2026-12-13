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
      return file
        ? `import * as page from ${q(file)};\nexport default page.default;\nexport const meta = page.meta;\n`
        : "export default undefined;\nexport const meta = undefined;\n"
    }
  },
} satisfies VirtualModuleSpec
