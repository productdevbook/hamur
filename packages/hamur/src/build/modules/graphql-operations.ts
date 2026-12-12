import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { operationBinding } from "../graphql-operations.ts"

const q = JSON.stringify

const APP_GRAPHQL = join(import.meta.dir, "../../app/graphql.ts")

/** `#hamur/graphql-operations` (both targets): one `TypedDocument` per operation, without its text, and the endpoint `$graphql` posts to. */
function operationsModule(hamur: HamurContext, path: string): string {
  const lines = [`import { setGraphQLEndpoint } from ${q(APP_GRAPHQL)};`, `setGraphQLEndpoint(${q(path)});`]
  const renamed: string[] = []
  for (const operation of hamur.graphql?.operations ?? []) {
    const binding = operationBinding(operation.name)
    const value = `{ documentId: ${q(operation.documentId)}, operationName: ${q(operation.name)}, kind: ${q(operation.kind)} }`
    if (binding === operation.name) lines.push(`export const ${binding} = ${value};`)
    else {
      lines.push(`const ${binding} = ${value};`)
      renamed.push(`${binding} as ${operation.name}`)
    }
  }
  if (renamed.length) lines.push(`export { ${renamed.join(", ")} };`)
  return `${lines.join("\n")}\n`
}

export default {
  id: "#hamur/graphql-operations",
  source: (hamur) => {
    const config = hamur.options.server.graphql
    if (config === false) return
    return () => operationsModule(hamur, config.path)
  },
} satisfies VirtualModuleSpec
