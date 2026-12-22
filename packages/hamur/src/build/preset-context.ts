import { readdir } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import type { PresetContext } from "../presets/types.ts"
import { functionRules } from "../presets/vercel-output.ts"
import type { HamurContext } from "./context.ts"
import type { PrerenderedPage } from "./prerender.ts"

/** `hamur` with what the build wrote, for `finalize`; the same object, so the kit state and hooks keyed on it still find it. */
export async function presetContext(hamur: HamurContext, prerendered: PrerenderedPage[]): Promise<PresetContext> {
  const publicDir = join(hamur.options.outputDir, "public")
  const entries = await readdir(publicDir, { recursive: true, withFileTypes: true })
  const publicFiles = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort()
  return Object.assign(hamur, {
    serverEntry: join(hamur.options.outputDir, "server", "index.mjs"),
    publicFiles,
    prerendered,
    functions: functionRules(hamur).groups,
  })
}
