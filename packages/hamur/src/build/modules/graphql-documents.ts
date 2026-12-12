import type { VirtualModuleSpec } from "../vfs.ts"

const q = JSON.stringify

export default {
  id: "#hamur/graphql-documents",
  source: (hamur) => {
    const config = hamur.options.server.graphql
    if (config === false) return
    return (target) => {
      if (target === "client") return "export default null;\n"
      const entries = (hamur.graphql?.operations ?? []).map(
        ({ documentId, document, depth, aliases }) =>
          `  ${q(documentId)}: { document: ${q(document)}, depth: ${depth}, aliases: ${aliases} },`,
      )
      return entries.length ? `export default {\n${entries.join("\n")}\n};\n` : "export default {};\n"
    }
  },
} satisfies VirtualModuleSpec
