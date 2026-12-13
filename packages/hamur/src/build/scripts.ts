import { relative } from "node:path"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"

/** `.client` plugins under `app.scripts: false`. */
export async function scriptsWarnings(hamur: HamurContext): Promise<string[]> {
  const { options } = hamur
  const warnings: string[] = []
  if (!options.app.scripts) {
    for (const plugin of hamur.plugins) {
      if (plugin.mode === "client")
        warnings.push(diagnostic("HAMUR_W1193", { file: relative(options.rootDir, plugin.src) }))
    }
  }
  return warnings
}
