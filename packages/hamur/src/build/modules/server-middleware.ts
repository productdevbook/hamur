import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { graphqlErrorReport } from "../graphql.ts"

const q = JSON.stringify

/** In `hamur dev`, a schema or an operation file with errors makes every request answer 500 with them, which the page overlay shows. */
function graphqlErrorMiddleware(hamur: HamurContext): string[] {
  const message = graphqlErrorReport(hamur.graphql)
  if (!hamur.options.dev || !message) return []
  return [
    `  { name: "graphql-schema", handler: () => Promise.resolve({ default: () => { throw new Error(${q(message)}); } }) },`,
  ]
}

export default {
  id: "#hamur/server-middleware",
  source: (hamur) => (target) => {
    if (target === "client") return "export default [];\n"
    const entries = graphqlErrorMiddleware(hamur)
    return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
  },
} satisfies VirtualModuleSpec
