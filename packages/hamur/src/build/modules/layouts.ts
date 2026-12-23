import { readHandlersOf } from "../page-reads.ts"
import { handlerLoads, tableSource } from "../route-values.ts"
import type { VirtualModuleSpec } from "../vfs.ts"

const q = JSON.stringify

export default {
  id: "#hamur/layouts",
  source: (hamur) => (target) => {
    const entries = hamur.layouts.map((layout) => {
      const load = `() => import(${q(layout.file)})`
      const name = q(layout.name)
      if (!layout.reads) return `  ${name}: ${load},`
      const handlers = target === "client" ? "" : `, readHandlers: readHandlers[${name}]`
      return `  ${name}: Object.assign(${load}, { reads: reads[${name}]${handlers} }),`
    })
    const reading = hamur.layouts.filter((layout) => layout.reads)
    const reads = `export const reads = ${q(Object.fromEntries(reading.map((layout) => [layout.name, layout.reads])))};\n`
    const readHandlers =
      target === "client"
        ? ""
        : tableSource(
            hamur,
            "const readHandlers =",
            Object.fromEntries(reading.map((layout) => [layout.name, handlerLoads(readHandlersOf(layout))])),
          )
    return `${reads}${readHandlers}${entries.length ? `export default {\n${entries.join("\n")}\n};\n` : "export default {};\n"}`
  },
} satisfies VirtualModuleSpec
