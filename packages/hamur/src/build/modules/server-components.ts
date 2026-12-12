import type { VirtualModuleSpec } from "../vfs.ts"
import { SERVER_COMPONENTS_MODULE } from "../import-guard.ts"

const q = JSON.stringify

export default {
  id: SERVER_COMPONENTS_MODULE,
  source: (hamur) => (target) => {
    const entries = target === "server" ? (hamur.serverComponents ?? []) : []
    return entries.length
      ? `export default new Map([\n${entries.map(({ name, file }) => `  [${q(name)}, () => import(${q(file)})],`).join("\n")}\n]);\n`
      : "export default new Map();\n"
  },
} satisfies VirtualModuleSpec
