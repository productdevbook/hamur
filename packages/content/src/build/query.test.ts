import { expect, test } from "bun:test"
import { clientModule, doorOf, resolveClientQuery } from "./query.ts"

test("the dev door adds the refresh route; no production door has it", () => {
  expect(doorOf("bun", false)).toBe("../server/door.ts")
  expect(doorOf("static", false)).toBe("../server/door-static.ts")
  expect(doorOf("node", true)).toBe("../server/door-dev.ts")
  expect(doorOf("static", true)).toBe("../server/door-dev-static.ts")
})

test('content.clientQuery is "api" by default and "local" on the static preset', () => {
  expect(resolveClientQuery(undefined, "bun")).toBe("api")
  expect(resolveClientQuery(undefined, "static")).toBe("local")
  expect(resolveClientQuery("local", "node")).toBe("local")
})

test("a wrong content.clientQuery fails the build", () => {
  expect(() => resolveClientQuery("sql", "bun")).toThrow('content.clientQuery must be "api" or "local" (got "sql")')
  expect(() => resolveClientQuery("api", "static")).toThrow(
    'content.clientQuery "api" needs a server; the static preset uses "local"',
  )
})

const CONFIG = {
  collections: {
    blog: { type: "page" as const, source: "blog/*.md", order: ["date", "DESC"] as ["date", "DESC"] },
    authors: { type: "data" as const, source: "a/*.yml", expose: false },
  },
}

test('under "local" only an exposed collection imports its chunk; an expose: false collection gets none', () => {
  expect(clientModule(CONFIG, "local")).toBe(
    [
      "export default {",
      '  mode: "local",',
      "  collections: {",
      '    "blog": {"type":"page","expose":true,"order":["date","DESC"], load: () => import("#hamur/content/chunks/blog.json") },',
      '    "authors": {"type":"data","expose":false},',
      "  },",
      "};",
      "",
    ].join("\n"),
  )
})

test('under "api" no collection imports a chunk', () => {
  expect(clientModule(CONFIG, "api")).not.toContain("import(")
})

test("with content.raw on the client module carries app.baseURL", () => {
  expect(clientModule(CONFIG, "api", undefined, "/docs/")).toContain('  raw: "/docs/",\n')
  expect(clientModule(CONFIG, "api")).not.toContain("raw:")
})
