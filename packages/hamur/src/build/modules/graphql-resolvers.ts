import type { VirtualModuleSpec } from "../vfs.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/graphql-resolvers",
  source: (hamur) => {
    const { options } = hamur
    const config = hamur.options.server.graphql
    if (config === false) return
    return (target) => {
      if (target === "client") return "export default null;\n"
      const files = hamur.graphql?.files
      const resolvers = (files?.resolverFiles ?? []).map(
        (file) => `    { file: ${q(shownFile(options.rootDir, file))}, load: () => import(${q(file)}) },`,
      )
      const context = files?.contextFile ? `  context: () => import(${q(files.contextFile)}),\n` : ""
      return `export default {\n  resolvers: [${resolvers.length ? `\n${resolvers.join("\n")}\n  ` : ""}],\n${context}};\n`
    }
  },
} satisfies VirtualModuleSpec
