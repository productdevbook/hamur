import { diagnostic, DiagnosticError } from "../../shared/diagnostics/index.ts"
import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { sourceDirs } from "../layers.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

const SHARED_REROUTE = join(import.meta.dir, "../../shared/reroute.ts")

export const REROUTE_FILES = ["reroute.ts", "reroute.js", "reroute.mts"]

const rerouteScanner = new Bun.Transpiler({ loader: "ts" })

/** `#hamur/reroute` (both targets): imported by every entry, it hands `input` and `output` of the highest layer's `app/reroute.ts` to `shared/reroute.ts`; `undefined` without one. */
async function rerouteModule(hamur: HamurContext): Promise<string> {
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of REROUTE_FILES) {
      const file = join(srcDir, name)
      if (!(await Bun.file(file).exists())) continue
      const shown = shownFile(hamur.options.rootDir, file)
      const names = rerouteScanner.scan(await Bun.file(file).text()).exports
      if (names.includes("load")) throw new DiagnosticError("HAMUR_E1434", diagnostic("HAMUR_E1434", { shown }))
      if (!names.includes("input") && !names.includes("output"))
        throw new DiagnosticError("HAMUR_E1435", diagnostic("HAMUR_E1435", { shown }))
      return [
        `import { setReroute } from ${q(SHARED_REROUTE)};`,
        `import * as reroute from ${q(file)};`,
        "setReroute(reroute);",
        "export default reroute;",
        "",
      ].join("\n")
    }
  }
  return "export default undefined;\n"
}

export default {
  id: "#hamur/reroute",
  source: (hamur) => () => rerouteModule(hamur),
} satisfies VirtualModuleSpec
