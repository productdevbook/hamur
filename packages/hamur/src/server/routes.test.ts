import { expect, test } from "bun:test"
import { MalformedPathError } from "../router/index.ts"
import { createServerRouter, loadHandler, sameShape, type LazyServerRoute } from "./routes.ts"

const route = (path: string, method?: string): LazyServerRoute => ({
  name: path,
  path,
  ...(method ? { method } : {}),
  fn: { id: path, name: path, file: "x.ts", export: "x", raw: true },
  handler: async () => ({ default: () => `${method ?? "*"} ${path}` }),
})

test("method routes win over the any-method route; HEAD falls back to GET", () => {
  const get = route("/api/users", "GET")
  const any = route("/api/users")
  const router = createServerRouter([get, any, route("/api/users/:id", "DELETE")])
  expect(router.match("/api/users", "GET")!.route).toBe(get)
  expect(router.match("/api/users", "HEAD")!.route).toBe(get)
  expect(router.match("/api/users", "POST")!.route).toBe(any)
  expect(router.match("/api/users/1", "DELETE")).toEqual({ route: expect.anything(), params: { id: "1" } })
  expect(router.match("/api/users/1", "GET")).toBeUndefined()
  expect(router.match("/nope", "GET")).toBeUndefined()
})

test("at gives the routes of a path by method, with its params", () => {
  const get = route("/api/users/:id", "GET")
  const any = route("/api/users/:id")
  const found = createServerRouter([get, any]).at("/api/users/1")!
  expect([found.path, found.params, [...found.methods]]).toEqual([
    "/api/users/:id",
    { id: "1" },
    [
      ["GET", get],
      ["*", any],
    ],
  ])
  expect(createServerRouter([get]).at("/nope")).toBeUndefined()
})

test("routes are matched below baseURL and a malformed escape throws", () => {
  const router = createServerRouter([route("/api/:name")], "/app/")
  expect(router.match("/app/api/a%20b", "GET")!.params).toEqual({ name: "a b" })
  expect(router.match("/api/x", "GET")).toBeUndefined()
  expect(() => router.match("/app/api/%E0%A4%A", "GET")).toThrow(MalformedPathError)
})

test("sameShape ignores param names only", () => {
  expect(sameShape("/users/:id", "/users/:uid")).toBe(true)
  expect(sameShape("/users/:id", "/users/:id?")).toBe(false)
  expect(sameShape("/users/:id", "/users/me")).toBe(false)
})

test("loadHandler imports once and rejects a module without a handler", async () => {
  let imports = 0
  const entry = { name: "x", handler: async () => (imports++, { default: () => "x" }) }
  expect(await loadHandler(entry)).toBe(await loadHandler(entry))
  expect(imports).toBe(1)
  await expect(loadHandler({ name: "bad", handler: async () => ({}) })).rejects.toThrow('server middleware "bad"')
})
