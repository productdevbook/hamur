import type { AdapterServerEntry } from "../../packages/hamur/src/adapter/types.ts"
import { defineHandler } from "../../packages/hamur/src/runtime/function.ts"
import { createAppHandler } from "../../packages/hamur/src/runtime/handler.ts"
import { createStorageHandler, type StorageHandlerOptions } from "../../packages/hamur/src/server/storage/handler.ts"

const adapter: AdapterServerEntry = { render: async () => ({ body: "<p>page</p>" }) }

export function serveStorageHandler(mount: string, options: StorageHandlerOptions, route = "/_storage/**:key?") {
  const storageHandler = createStorageHandler(mount, options)
  const handler = defineHandler({
    method: "*",
    route,
    raw: true,
    handler: ({ key }: { key?: string[] }, { event }) => storageHandler(event, key),
  })
  const app = createAppHandler({
    routes: [],
    adapter,
    rootId: "r",
    serverRoutes: [
      {
        name: "storage",
        path: route,
        fn: { id: "storage", name: "storage", file: "storage.ts", export: "storage", raw: true },
        handler: async () => ({ default: handler }),
      },
    ],
  })
  const server = Bun.serve({ port: 0, fetch: (request) => app.fetch(request) })
  return {
    url: `http://localhost:${server.port}${route.slice(0, route.indexOf("/**"))}`,
    stop: () => server.stop(true),
  }
}
