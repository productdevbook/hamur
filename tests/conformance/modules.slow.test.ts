import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import type { Fixture } from "../utils/app.ts"
import { entryPath } from "./modules/demo.ts"
import {
  assertAnswer,
  closeModuleFixture,
  failureMessage,
  mismatches,
  moduleFixture,
  pageStylesheets,
  runCheck,
  validateModuleFile,
  type ConformanceCheck,
  type ConformanceModuleFile,
  type ModuleLibrary,
} from "./module-runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")
const MODULES = join(import.meta.dir, "modules")

const ANGULAR_MODULES = new Set(["@hamur/image", "@hamur/icon", "@hamur/auth", "@hamur/content"])
const QWIK_MODULES = new Set(["@hamur/content"])
const libraries = readdirSync(FIXTURES)
  .filter((name) => name.startsWith("conformance-"))
  .map((name) => name.slice("conformance-".length) as ModuleLibrary)
  .sort()

const defs: Array<{ file: string; def: ConformanceModuleFile }> = []
for (const file of readdirSync(MODULES)
  .filter((name) => name.endsWith(".ts"))
  .sort()) {
  defs.push({ file, def: validateModuleFile(`tests/conformance/modules/${file}`, await import(join(MODULES, file))) })
}

for (const { def } of defs)
  for (const library of libraries) {
    if (library === "angular" && !ANGULAR_MODULES.has(def.module)) continue
    if (library === "qwik" && !QWIK_MODULES.has(def.module)) continue
    describe(`${def.module} · conformance-${library}`, () => {
      let app: Fixture
      beforeAll(async () => {
        app = await moduleFixture(def, library)
      }, 120_000)
      afterAll(() => closeModuleFixture(def, library))

      for (const check of def.checks)
        if (check.libraries?.includes(library) ?? true)
          test(`${check.path} · ${check.name}`, () => runCheck(def, library, check, app))
    })
  }

describe("conformance module runner", () => {
  const check: ConformanceCheck = {
    name: "renders",
    path: "/x",
    contains: ["a", /b+/],
    excludes: ["c"],
    headers: { "x-m": "on" },
  }
  const answer = (body: string, status = 200, headers: Record<string, string> = { "x-m": "on" }) => ({
    status,
    headers: new Headers(headers),
    body,
  })

  test("an answer that matches has no mismatch", () => {
    expect(mismatches(check, answer("a bb"))).toEqual([])
  })

  test("every miss names what was expected and what was found", () => {
    const found = mismatches(check, answer("c", 500, {}))
    expect(found.map((entry) => entry.expected)).toEqual([
      "status 200",
      'the body to contain "a"',
      "the body to contain /b+/",
      'the body not to contain "c"',
      "header x-m: on",
    ])
    expect(found[0]!.found).toBe('status 500, body "c"')
    expect(found.at(-1)!.found).toBe("no x-m header")
  })

  test("the failure message names the module, the library, the path and the check", () => {
    const message = failureMessage("@hamur/adapter-demo", "vue", check, mismatches(check, answer("zzz")))
    expect(message).toStartWith("module @hamur/adapter-demo · conformance-vue · /x · renders\n")
    expect(message).toContain('expected the body to contain "a"')
    expect(message).toContain('found    body "zzz"')
    expect(() => assertAnswer("@hamur/adapter-demo", "vue", check, answer("zzz"))).toThrow(message)
  })

  test("cookiesFrom sends the cookies of its path with the check's request", async () => {
    const requests: Array<{ path: string; cookie: string | null }> = []
    const app = {
      fetch: async (path: string, init?: RequestInit) => {
        requests.push({ path, cookie: new Headers(init?.headers).get("cookie") })
        return path === "/enter"
          ? new Response(null, {
              status: 302,
              headers: [
                ["set-cookie", "a=1; Path=/; HttpOnly"],
                ["set-cookie", "b=2"],
              ],
            })
          : new Response("ok")
      },
    }
    const entered: ConformanceCheck = { name: "n", path: "/page", cookiesFrom: "/enter", contains: ["ok"] }
    await runCheck({ module: "m", checks: [entered] }, "react", entered, app)
    expect(requests).toEqual([
      { path: "/enter", cookie: null },
      { path: "/page", cookie: "a=1; b=2" },
    ])
  })

  test("a module file is validated", () => {
    expect(() => validateModuleFile("m.ts", { checks: [] })).toThrow("m.ts: export `module` must be")
    expect(() => validateModuleFile("m.ts", { module: "x", checks: [] })).toThrow("non-empty array")
    expect(() => validateModuleFile("m.ts", { module: "x", checks: [{ name: "n", path: "x" }] })).toThrow(
      'checks[0] needs a `name` and a `path` that starts with "/"',
    )
    expect(() => validateModuleFile("m.ts", { module: "x", checks: [check], files: 1 })).toThrow(
      "`files` must be a function",
    )
  })

  test("a stylesheets check reads the linked and the inline CSS, not the other links", async () => {
    const html =
      '<link rel="stylesheet" href="/a.css?x=1&amp;y=2"><link rel="preload" href="/b.css"><style data-x>i{}</style>'
    expect(await pageStylesheets({ fetch: async (path) => new Response(`from ${path}`) }, html)).toBe(
      "from /a.css?x=1&y=2\n\ni{}",
    )
  })

  test("eight libraries are found, one fixture each", () => {
    expect(libraries).toEqual(["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"])
  })

  test("a module file is picked up for each library", () => {
    expect(defs.map((entry) => entry.file)).toEqual(expect.arrayContaining(["auth.ts", "demo.ts", "fonts.ts"]))
  })

  test("a broken adapter entry of the demo module fails its check, naming module, library and path", async () => {
    const demo = defs.find((entry) => entry.file === "demo.ts")!.def
    const app = await moduleFixture(demo, "vue", (files) => ({
      ...files,
      [entryPath("vue")]: `export const demoLabel = (): string => "broken";\n`,
    }))
    try {
      const error = await runCheck(demo, "vue", demo.checks[0]!, app).then(
        () => undefined,
        (thrown: Error) => thrown,
      )
      expect(error?.message).toStartWith(`module ${demo.module} · conformance-vue · /demo-module · `)
      expect(error?.message).toContain("expected the body to contain /demo:(react|vue|preact|svelte|solid|html)/")
      expect(error?.message).toContain('found    body "<body')
      expect(await (await app.fetch("/demo-module", { headers: { accept: "text/html" } })).text()).toContain(
        "<p>broken</p>",
      )
    } finally {
      await app.close()
    }
  }, 120_000)
})
