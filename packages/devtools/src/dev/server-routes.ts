import type { DevRouteTable, DevServerRoutes } from "hamur/kit"

export type ServerRouteRow = DevRouteTable["serverRoutes"][number] & {
  middleware: string[]
  bodySchema?: Record<string, unknown>
}

/** `api/server-routes`: the route table's server routes, the serving process's middleware on each and the JSON Schema of each handler's `schema.body`; both are empty while no server process serves. */
export function serverRoutesAnswer(table: DevRouteTable, served: DevServerRoutes | undefined): ServerRouteRow[] {
  return table.serverRoutes.map((route) => {
    const bodySchema = served?.bodySchemas[`${route.method} ${route.path}`]
    return { ...route, middleware: served?.middleware ?? [], ...(bodySchema ? { bodySchema } : {}) }
  })
}
