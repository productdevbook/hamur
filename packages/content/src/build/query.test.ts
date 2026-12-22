import { expect, test } from "bun:test"
import { signedIn } from "./access.ts"
import { loadStaticPreset } from "../../../../tests/utils/static-preset.ts"
import { clientModule, doorOf, resolveClientQuery } from "./query.ts"

test("the dev door adds the refresh route; no production door has it", () => {
  expect(doorOf("bun", false)).toBe("../server/door.ts")
  expect(doorOf("static", false)).toBe("../server/door-static.ts")
  expect(doorOf("node", true)).toBe("../server/door-dev.ts")
  expect(doorOf("static", true)).toBe("../server/door-dev-static.ts")
})

test("under hamur dev a static preset whose rows are read at run time keeps the query endpoint; its build does not", () => {
  expect(doorOf("static", true, true)).toBe("../server/door-dev.ts")
  expect(doorOf("static", false, true)).toBe("../server/door-static.ts")
})

test('content.clientQuery is "api" by default and "local" on the static preset', () => {
  expect(resolveClientQuery(undefined, "bun")).toBe("api")
  expect(resolveClientQuery(undefined, "static")).toBe("local")
  expect(resolveClientQuery("local", "node")).toBe("local")
})

test("every static preset, one of your own included, queries locally and has the static doors", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["cloudflare-pages-static", "netlify-static", "gitlab-pages", own]) {
    expect([preset, resolveClientQuery(undefined, preset)]).toEqual([preset, "local"])
    expect(() => resolveClientQuery("api", preset)).toThrow(
      'content.clientQuery "api" needs a server; a static preset uses "local"',
    )
    expect([preset, doorOf(preset, false)]).toEqual([preset, "../server/door-static.ts"])
    expect([preset, doorOf(preset, true)]).toEqual([preset, "../server/door-dev-static.ts"])
  }
  expect(resolveClientQuery(undefined, "cloudflare-pages")).toBe("api")
  expect(doorOf("cloudflare-pages", false)).toBe("../server/door.ts")
})

test("a wrong content.clientQuery fails the build", () => {
  expect(() => resolveClientQuery("sql", "bun")).toThrow('content.clientQuery must be "api" or "local" (got "sql")')
  expect(() => resolveClientQuery("api", "static")).toThrow(
    'content.clientQuery "api" needs a server; a static preset uses "local"',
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
      '    "blog": {"type":"page","expose":true,"order":["date","DESC"], load: () => import.meta.server ? undefined : import("#hamur/content/chunks/blog.json") },',
      '    "authors": {"type":"data","expose":false},',
      "  },",
      "};",
      "",
    ].join("\n"),
  )
})

test("the client module imports no chunk in the server build", () => {
  const importsWith = (server: boolean) =>
    new Bun.Transpiler({ loader: "js", define: { "import.meta.server": String(server) } }).transformSync(
      clientModule(CONFIG, "local"),
    )
  expect(importsWith(false)).toContain('import("#hamur/content/chunks/blog.json")')
  expect(importsWith(true)).not.toContain("content/chunks")
})

test('under "api" no collection imports a chunk', () => {
  expect(clientModule(CONFIG, "api")).not.toContain("import(")
})

test("with content.raw on the client module carries app.baseURL", () => {
  expect(clientModule(CONFIG, "api", undefined, "/docs/")).toContain('  raw: "/docs/",\n')
  expect(clientModule(CONFIG, "api")).not.toContain("raw:")
})

test("a collection a browser cannot query is marked basicAuth", () => {
  expect(clientModule(CONFIG, "api", undefined, undefined, undefined, new Set(["blog"]))).toContain(
    '    "blog": {"type":"page","expose":true,"order":["date","DESC"],"basicAuth":true},',
  )
})

test("a page under a basicAuth rule that the query endpoint does not share keeps its collection out of the browser", () => {
  const basicAuth = { username: "admin", password: "x" }
  const page = (path: string) => ({ collection: "blog", id: path, stem: path, extension: "md", path }) as never
  const signed = (routeRules: Record<string, unknown>) =>
    signedIn({ options: { app: { caseSensitive: true } } as never, routeRules: routeRules as never })
  expect(signed({ "/blog/**": { basicAuth } })(page("/blog/a"))).toBe(true)
  expect(signed({ "/blog/**": { basicAuth } })(page("/docs/a"))).toBe(false)
  expect(signed({ "/**": { basicAuth } })(page("/blog/a"))).toBe(false)
  expect(signed({ "/blog/**": { ipRestriction: { deny: ["192.0.2.0/24"] } } })(page("/blog/a"))).toBe(false)
})

test('a closed collection is marked closed and has no chunk under "local"; with @hamur/auth the module holds the login page', () => {
  const closed = {
    collections: {
      ...CONFIG.collections,
      guides: { type: "page" as const, source: "g/*.md", read: "signedIn" as const },
    },
  }
  const local = clientModule(closed, "local")
  expect(local).toContain('    "guides": {"type":"page","expose":true,"closed":true},')
  expect(local).not.toContain("chunks/guides")
  expect(local).toContain("chunks/blog")
  expect(local).not.toContain("login")
  const signedInto = clientModule(closed, "api", undefined, undefined, undefined, undefined, true)
  expect(signedInto).toStartWith('import { redirect } from "#hamur/auth/guards";\n\nexport default {')
  expect(signedInto).toContain("  login: redirect.login,\n")
})
