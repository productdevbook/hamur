import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { type BuildTarget } from "../vfs.ts"
import { servesMcp, resourceInfo } from "../module-parts.ts"

const q = JSON.stringify

const MCP_ENDPOINT = join(import.meta.dir, "../../server/mcp/endpoint.ts")

/** `#hamur/mcp` (server): registers the protocol with `defineHandler`, with the app's name and version as `serverInfo`. */
function mcpModule(hamur: HamurContext, target: BuildTarget): string {
  if (target === "client" || !servesMcp(hamur)) return "export {};\n"
  const { name, version } = resourceInfo(hamur.options.rootDir)
  return [
    `import { installMcp } from ${q(MCP_ENDPOINT)};`,
    `installMcp(${q({ ...(name !== undefined ? { name } : {}), ...(version !== undefined ? { version } : {}) })});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/mcp",
  source: (hamur) => (target) => mcpModule(hamur, target),
} satisfies VirtualModuleSpec
