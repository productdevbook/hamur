import { expect, test } from "bun:test"
import type { DevRouteTable } from "hamur/kit"
import { serverRoutesAnswer } from "./server-routes.ts"

const table: DevRouteTable = {
  pages: [],
  serverRoutes: [
    { method: "POST", path: "/api/greet", name: "/api/greet", file: "server/greet.ts", rules: { cors: true } },
    { method: "*", path: "/api/**:rest", name: "/api/**:rest", file: "server/all.ts", rules: {} },
  ],
  routeRules: {},
}

test("the server routes answer holds the table's rows, the middleware and the body schema of the route that has one", () => {
  const schema = { type: "object", properties: { name: { type: "string" } } }
  expect(serverRoutesAnswer(table, { middleware: ["audit"], bodySchemas: { "POST /api/greet": schema } })).toEqual([
    {
      method: "POST",
      path: "/api/greet",
      name: "/api/greet",
      file: "server/greet.ts",
      rules: { cors: true },
      middleware: ["audit"],
      bodySchema: schema,
    },
    {
      method: "*",
      path: "/api/**:rest",
      name: "/api/**:rest",
      file: "server/all.ts",
      rules: {},
      middleware: ["audit"],
    },
  ])
})

test("while no server process serves the rows have no middleware and no schema", () => {
  const rows = serverRoutesAnswer(table, undefined)
  expect(rows.map((row) => [row.path, row.middleware, "bodySchema" in row])).toEqual([
    ["/api/greet", [], false],
    ["/api/**:rest", [], false],
  ])
})

test("a schema is attached only to the row whose method and path it is keyed by", () => {
  const rows = serverRoutesAnswer(table, {
    middleware: [],
    bodySchemas: { "GET /api/greet": { type: "object" }, "POST /api/other": { type: "object" } },
  })
  expect(rows.some((row) => "bodySchema" in row)).toBe(false)
})
