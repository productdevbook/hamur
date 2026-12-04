import { relative } from "node:path"
import type { HamurContext } from "./context.ts"

/** `.client` plugins under `app.scripts: false`. */
export async function scriptsWarnings(hamur: HamurContext): Promise<string[]> {
  const { options } = hamur
  const warnings: string[] = []
  if (!options.app.scripts) {
    for (const plugin of hamur.plugins) {
      if (plugin.mode === "client")
        warnings.push(
          `Plugin ${relative(options.rootDir, plugin.src)} never runs: app.scripts is false and the app ships no client`,
        )
    }
  }
  return warnings
}
