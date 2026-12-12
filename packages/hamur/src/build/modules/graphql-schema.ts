import type { VirtualModuleSpec } from "../vfs.ts"
import { serializeSchema } from "../../server/graphql/schema.ts"

const q = JSON.stringify

export default {
  id: "#hamur/graphql-schema",
  source: (hamur) => {
    const config = hamur.options.server.graphql
    if (config === false) return
    return (target) => {
      if (target === "client") return "export default null;\n"
      const state = hamur.graphql
      if (!state?.compact) return `export default null;\nexport const errors = ${q(state?.errors ?? [])};\n`
      return `export default ${serializeSchema(state.compact, { descriptions: config.introspection })};\n`
    }
  },
} satisfies VirtualModuleSpec
