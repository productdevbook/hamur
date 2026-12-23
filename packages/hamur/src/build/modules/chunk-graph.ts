import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import { graphSpecifier } from "../chunks.ts"
import { CHUNK_STYLES, holdsDocuments } from "../islands.ts"
import { RUNTIME } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/chunk-graph",
  source: (hamur) => {
    const { options, adapter } = hamur
    return () =>
      [
        `import { installPreload } from ${q(join(RUNTIME, "preload.ts"))};`,
        `export { importChunk, readParts${holdsDocuments(hamur) ? `, ${CHUNK_STYLES}` : ""} } from ${q(join(RUNTIME, "preload.ts"))};`,
        `installPreload(${q(graphSpecifier(options.appId))}, ${q(options.app.crossOrigin ?? false)}${adapter.renderImports ? ", undefined, true" : ""});`,
        "",
      ].join("\n")
  },
} satisfies VirtualModuleSpec
