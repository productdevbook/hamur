import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { usesWebmcp } from "../module-parts.ts"

const q = JSON.stringify

export const WEBMCP_APP = join(import.meta.dir, "../../app/webmcp.ts")

/** One `{ name, load }` line per scanned tool, in scan order. */
export const webmcpRecords = (hamur: HamurContext): string[] =>
  hamur.tools.map((tool) => `  { name: ${q(tool.name)}, load: () => import(${q(tool.path)}) },`)

/** One `route name: () => import(page)` line per page that exports `tools`. */
export const webmcpPageRecords = (hamur: HamurContext): string[] =>
  hamur.pageTools.map((page) => `  ${q(page.route)}: () => import(${q(page.file)}),`)

const WEBMCP_NAMES = "tools.map((tool) => tool.name)"

function webmcpModule(hamur: HamurContext, target: "client" | "server"): string {
  if (target === "server" || !usesWebmcp(hamur)) return "export default undefined;\n"
  if (!hamur.pageTools.length)
    return [
      `import { installTools } from ${q(WEBMCP_APP)};`,
      `export default (app) => installTools(app, [`,
      ...webmcpRecords(hamur),
      `]);`,
      "",
    ].join("\n")
  return [
    `import { installTools, registerPageTools } from ${q(WEBMCP_APP)};`,
    `const tools = [`,
    ...webmcpRecords(hamur),
    `];`,
    `const pages = {`,
    ...webmcpPageRecords(hamur),
    `};`,
    `export default (app) => {`,
    `  installTools(app, tools);`,
    `  registerPageTools(app, ${WEBMCP_NAMES}, pages);`,
    `};`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/webmcp",
  source: (hamur) => (target) => webmcpModule(hamur, target),
} satisfies VirtualModuleSpec
