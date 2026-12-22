import { readHandlersOf } from "../page-reads.ts"
import { handlerLoads, source as sourceOf } from "../route-values.ts"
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
    const withLoader = hamur.layouts.filter((layout) => layout.loader)
    const loaders =
      target === "client"
        ? `export const loaders = ${q(withLoader.map((layout) => layout.name))};\n`
        : `export const loaders = {${withLoader.map((layout) => `\n  ${q(layout.name)}: () => import(${q(layout.loader!)}),`).join("")}${withLoader.length ? "\n" : ""}};\n`
    const searchKeys = `export const searchKeys = ${q(Object.fromEntries(withLoader.flatMap((layout) => (layout.searchKeys ? [[layout.name, layout.searchKeys]] : []))))};\n`
    const shared = withLoader.filter((layout) => layout.sharedLoader)
    const sharedLoaders = `export const sharedLoaders = {${shared.map((layout) => `\n  ${q(layout.name)}: () => import(${q(layout.loader!)}),`).join("")}${shared.length ? "\n" : ""}};\n`
    const reading = hamur.layouts.filter((layout) => layout.reads)
    const reads = `export const reads = ${q(Object.fromEntries(reading.map((layout) => [layout.name, layout.reads])))};\n`
    const readHandlers =
      target === "client"
        ? ""
        : `export const readHandlers = ${sourceOf(Object.fromEntries(reading.map((layout) => [layout.name, handlerLoads(readHandlersOf(layout))])))};\n`
    return `${reads}${readHandlers}${entries.length ? `export default {\n${entries.join("\n")}\n};\n` : "export default {};\n"}${loaders}${searchKeys}${sharedLoaders}`
  },
} satisfies VirtualModuleSpec
