import type { VirtualModuleSpec } from "../vfs.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/server-routes",
  source: (hamur) => {
    const { options } = hamur
    return (target) => {
      if (target === "client") return "export default [];\n"
      const entries = hamur.serverRoutes.map(({ name, path, method, file, fn }) => {
        return `  { name: ${q(name)}, path: ${q(path)}, ${method ? `method: ${q(method)}, ` : ""}file: ${q(shownFile(options.rootDir, file))}, fn: ${q({ ...fn, file: shownFile(options.rootDir, fn.file), handlerImport: undefined })}, handler: () => import(${q(file)}).then((module) => ({ default: module[${q(fn.export)}] })) },`
      })
      return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
    }
  },
} satisfies VirtualModuleSpec
