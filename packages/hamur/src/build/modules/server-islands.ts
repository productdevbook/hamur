import type { VirtualModuleSpec } from "../vfs.ts"

const q = JSON.stringify

export default {
  id: "#hamur/server-islands",
  source: (hamur) => (target) => {
    const entries = target === "server" ? (hamur.serverIslands ?? []) : []
    return entries.length
      ? `export default new Map([\n${entries.map(({ name, file }) => `  [${q(name)}, () => import(${q(file)})],`).join("\n")}\n]);\n`
      : "export default new Map();\n"
  },
} satisfies VirtualModuleSpec
