import { expect, test } from "bun:test"
import type { LazyServerRoute } from "../server/routes.ts"
import { defineHandler } from "../server/index.ts"
import { devServerRoutes, inlineRefs } from "./server-routes.ts"

const schema = (json: Record<string, unknown>) =>
  ({
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => json, output: () => json },
    },
  }) as never

const route = (path: string, method: string, options: Record<string, unknown>): LazyServerRoute => ({
  name: path,
  path,
  method,
  fn: { id: path, name: path, file: "/app/server/x.ts", export: "x", raw: false },
  handler: async () =>
    ({ default: defineHandler({ route: path, method, ...options, handler: () => ({}) } as never) }) as never,
})

test("a handler's input schema is its body schema, with component references inlined", () => {
  expect(
    inlineRefs(
      { $ref: "#/components/schemas/A" },
      { A: { type: "object", properties: { b: { $ref: "#/components/schemas/B" } } }, B: { type: "string" } },
    ),
  ).toEqual({ type: "object", properties: { b: { type: "string" } } })
  expect(
    inlineRefs(
      { $ref: "#/components/schemas/Loop" },
      { Loop: { properties: { next: { $ref: "#/components/schemas/Loop" } } } },
    ),
  ).toEqual({ properties: { next: { $ref: "#/components/schemas/Loop" } } })
})

test("devServerRoutes keys each body schema by method and path, skips a route without one and names the server middleware", async () => {
  const body = { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
  const answer = await devServerRoutes(
    [route("/api/greet", "POST", { input: schema(body) }), route("/api/ping", "GET", {})],
    [{ name: "audit", handler: async () => ({}) as never }],
    "/",
  )
  expect(answer).toEqual({ middleware: ["audit"], bodySchemas: { "POST /api/greet": body } })
})
