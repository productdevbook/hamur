import type { HamurContext } from "./context.ts"
import { VIRTUAL_MODULES } from "./modules/index.ts"
import { prepareServerOnlyPages } from "./server-only-pages.ts"
import { templateLoader } from "./vfs.ts"

export async function registerVirtualModules(hamur: HamurContext): Promise<void> {
  const { vfs } = hamur
  await prepareServerOnlyPages(hamur)
  for (const { id, source } of VIRTUAL_MODULES) {
    const registered = source(hamur)
    if (registered !== undefined) vfs.set(id, registered)
  }

  for (const template of hamur.templates) {
    vfs.setTemplate(
      `#hamur/${template.filename}`,
      (_target, module) => template.getContents(hamur, module),
      templateLoader(template.filename),
    )
  }
}
