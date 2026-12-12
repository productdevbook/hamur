import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

const APP_PARAMS = join(import.meta.dir, "../../app/params.ts")

/** `#hamur/params` (both targets): the `app/params/<name>.ts` matchers, imported by every entry before the route table is built; `default` maps each name to its checked function. */
function paramsModule(hamur: HamurContext): string {
  const { params, options } = hamur
  const modules = params.map((entry, index) => `import * as matcher${index} from ${q(entry.file)};`)
  const table = params.map(
    (entry, index) =>
      `  ${q(entry.name)}: { file: ${q(shownFile(options.rootDir, entry.file))}, match: matcher${index}.match },`,
  )
  return [
    `import { setParamMatchers } from ${q(APP_PARAMS)};`,
    ...modules,
    `export default setParamMatchers({${table.length ? `\n${table.join("\n")}\n` : ""}});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/params",
  source: (hamur) => () => paramsModule(hamur),
} satisfies VirtualModuleSpec
