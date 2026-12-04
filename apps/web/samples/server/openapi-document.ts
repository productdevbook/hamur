import { defineHandler, getOpenAPIDocument } from "hamur/server"

const ping = defineHandler({ route: "/api/ping", method: "GET", meta: { summary: "Ping" }, handler: () => "pong" })

const document = await getOpenAPIDocument({
  routes: [
    {
      name: "api-ping",
      path: "/api/ping",
      method: "GET",
      fn: { id: "api-ping", name: "ping", file: "server/ping.ts", export: "ping", raw: false },
      handler: async () => ({ default: ping }),
    },
  ],
  config: { info: { title: "Test API", version: "0.0.1" } },
})

console.log(Object.keys(document.paths))
