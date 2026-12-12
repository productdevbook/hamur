import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { hasShellRule } from "../../shared/shells.ts"
import { join } from "node:path"
import { SHELLS_PLACEHOLDER } from "../shells.ts"

const q = JSON.stringify

/** `#hamur/shells` (server): app path to the shell of a `prerender: "shell"` page; the build replaces the placeholder once the prerender has rendered them. */
function shellsModule(hamur: HamurContext): string {
  if (hamur.options.dev || !hamur.options.experimental.islands || !hasShellRule(hamur.routeRules))
    return "export default {};\n"
  return [
    `import { shellsFrom } from ${q(join(import.meta.dir, "../../shared/shells.ts"))};`,
    `export default shellsFrom(${q(SHELLS_PLACEHOLDER)});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/shells",
  source: (hamur) => () => shellsModule(hamur),
} satisfies VirtualModuleSpec
