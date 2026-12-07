import { createContext } from "../../build/context.ts"
import { devRouteTable, routesText } from "../../dev/routes.ts"
import type { Command } from "../types.ts"

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`

export const routes: Command = {
  name: "routes",
  summary: "Print server routes and pages in the order the router matches them",
  usage: "hamur routes [root] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { mode: { type: "string" }, debug: { type: "boolean" } },
  async run({ root, values, debug, config, out }) {
    const hamur = await createContext({ rootDir: root, mode: values.mode as string | undefined, debug, ...config })
    try {
      const table = devRouteTable(hamur)
      out.result(table)
      out.summary(`${plural(table.pages.length, "page")}, ${plural(table.serverRoutes.length, "server route")}`)
      out.line(routesText(table))
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
}
