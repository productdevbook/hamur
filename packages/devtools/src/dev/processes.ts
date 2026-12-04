import type { DevtoolsRegistry } from "hamur/kit"
import { json, type DataRoute } from "./handler.ts"

const ACTION = /^(.+)\/(restart|kill)$/

/** `api/processes` (GET) and `api/processes/<name>/restart`, `api/processes/<name>/kill` (POST, 204), only for a registered name. */
export function createProcessesRoute(processes: DevtoolsRegistry["processes"]): DataRoute {
  return {
    method: ["GET", "POST"],
    param: true,
    async answer(request, param) {
      if (param === undefined)
        return request.method === "GET"
          ? processes.list()
          : json({ error: 'Devtools data route "processes" answers GET' }, 405, { allow: "GET" })
      const match = ACTION.exec(param)
      if (!match)
        return json(
          {
            error: `No devtools data route "processes/${param}"; use processes/<name>/restart or processes/<name>/kill`,
          },
          404,
        )
      if (request.method !== "POST")
        return json({ error: `Devtools data route "processes/<name>/${match[2]}" answers POST` }, 405, {
          allow: "POST",
        })
      const name = match[1]!
      const done = match[2] === "restart" ? await processes.restart(name) : await processes.kill(name)
      if (!done) return json({ error: `No dev process ${JSON.stringify(name)}` }, 404)
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
    },
  }
}
