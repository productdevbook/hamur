import { expect, test } from "bun:test"
import { compileServerRoutes } from "./server-compiler.ts"
import { clientStubModule, serverNaming, type ServerFunctionFile } from "./functions.ts"

const file: ServerFunctionFile = {
  file: "/app/server/posts.ts",
  imports: [],
  exports: ["posts", "item"].map((name) => ({
    export: name,
    name,
    method: "GET",
    id: name,
    label: name,
    route: "/" + name,
  })),
}

const source = (handler: string, other = "") => `import { defineHandler } from "hamur/server"
export const posts = defineHandler({method: "GET", route: "/posts", handler: ${handler}${other}})`

test("server compilation binds each export independently and leaves the client stub alone", () => {
  const code =
    source("() => rows") +
    '\nexport const item = defineHandler({route: "/item", method: "GET", handler: async (input: Params) => load(input)})'
  const compiled = compileServerRoutes(file, code)
  expect(compiled.size).toBe(2)
  expect(compiled.get("posts")).toContain("handler()")
  expect(compiled.get("item")).toContain("handler(read(event))")
  expect(serverNaming(file, "/", new Map(), compiled).match(/bindGet:/g)).toHaveLength(2)
  expect(clientStubModule(file, "/")).not.toContain("bindGet")
  expect(compileServerRoutes(file, source("({ id }) => id")).has("posts")).toBe(true)
})

test("uncertain calls and handlers that need additional steps use the full pipeline", () => {
  for (const handler of [
    "(input, ctx) => ctx",
    "function () { return arguments }",
    "(...args) => args",
    "wrapped(() => 1)",
    "(input = {}) => input",
  ]) {
    expect(compileServerRoutes(file, source(handler)).size, handler).toBe(0)
  }
  for (const field of [
    "authorize: auth",
    "middleware: [auth]",
    "cache: {}",
    "timeout: 30",
    "output: schema",
    "input: schema",
    "handler: fn",
    "...extra",
  ]) {
    expect(compileServerRoutes(file, source("() => rows", ", " + field)).size, field).toBe(0)
  }
  expect(compileServerRoutes(file, source("() => rows").replace("hamur/server", "./wrapper")).size).toBe(0)
  expect(compileServerRoutes(file, source("() => rows").replace('"GET"', '"POST"')).size).toBe(0)
  const shared = {
    ...file,
    exports: file.exports.map((fn) => ({ ...fn, chain: [{ file: "auth.ts", exported: "guard" }] })),
  }
  expect(compileServerRoutes(shared, source("() => rows")).size).toBe(0)
})

test("raw GETs require an explicit literal raw option and a matching route definition", () => {
  const raw = { ...file, exports: file.exports.map((fn) => ({ ...fn, raw: true as const })) }
  const code = source("input => input", ", raw: true")
  expect(compileServerRoutes(raw, code).has("posts")).toBe(true)
  expect(compileServerRoutes(file, code).size).toBe(0)
  for (const field of [
    "",
    ", raw: false",
    ", raw: enabled",
    ", raw: true, authorize: auth",
    ", raw: true, ...options",
  ]) {
    expect(compileServerRoutes(raw, source("() => rows", field)).size).toBe(0)
  }
  expect(compileServerRoutes(raw, source("(_, ctx) => ctx.event", ", raw: true")).size).toBe(0)
})

test("GET methods compile only when they cannot inspect the full call", () => {
  const method = (field: string) => compileServerRoutes(file, source("").replace("handler: ", field)).get("posts")
  expect(method("handler() { return rows }")).toContain("handler()")
  expect(method("async handler(input: Params) { return input }")).toContain("handler(read(event))")
  for (const field of [
    "handler(input, ctx) { return ctx }",
    "handler(...args) { return args }",
    "handler(input = {}) { return input }",
    "handler() { return arguments.length }",
    "handler() { return () => arguments[1] }",
    "handler() { return `ctx: ${arguments[1]}` }",
    "handler() { return arg\\u0075ments[1] }",
    'handler() { return eval("arg" + "uments") }',
    "handler() { return 1 }, handler: () => 2",
    "handler: () => 2, handler() { return 1 }",
    "async *handler() { yield 1 }",
  ]) {
    expect(method(field), field).toBeUndefined()
  }
})
