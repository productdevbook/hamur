import { createContext } from "../../build/context.ts"
import { devRouteTable, routesText } from "../../dev/routes.ts"
import type { Command } from "../types.ts"

export const routes: Command = {
  name: "routes",
  summary: "Print server routes and pages in the order the router matches them",
  usage: "hamur routes [root] [--json] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { json: { type: "boolean" }, mode: { type: "string" }, debug: { type: "boolean" } },
  async run({ root, values, debug, config, out }) {
    const hamur = await createContext({ rootDir: root, mode: values.mode as string | undefined, debug, ...config })
    try {
      const table = devRouteTable(hamur)
      out(values.json ? JSON.stringify(table, null, 2) : routesText(table))
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
}
