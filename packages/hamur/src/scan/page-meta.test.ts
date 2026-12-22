import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  folderSsr,
  metaEntries,
  metaLiteralsChanged,
  metaLiteralsOf,
  mergeShellLiterals,
  parentsOf,
  pageRules,
  serverPageOf,
  setFolderSsr,
  setReadLiterals,
  shellLiteralsOf,
  unreadShellKeys,
  type MetaLiterals,
} from "./page-meta.ts"
import type { RouteRecord } from "./types.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe("metaEntries", () => {
  test("keys after a string, template or regex holding braces and the word meta are still found", () => {
    const code =
      'const a = "export const meta = {";\nexport const meta = { a: "}", b: /}[}]/, c: `x${"}"}}`, d: 1, parents: false };'
    expect(metaEntries(code).map((entry) => entry.key)).toContain("parents")
    expect(metaEntries("const t = `export const meta = { parents: false }`;")).toEqual([])
  })

  test("a division is not a regex", () => {
    expect(metaEntries("export const meta = { a: 4 / 2, parents: false };").map((entry) => entry.key)).toContain(
      "parents",
    )
  })
})

describe("metaLiteralsChanged", () => {
  async function page(source: string): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-meta-"))
    dirs.push(dir)
    const file = join(dir, "p.tsx")
    await writeFile(file, source)
    return file
  }
  const record = (file: string, read: MetaLiterals & { parents?: false | string } = {}): RouteRecord => {
    const route: RouteRecord = { name: "p", path: "/p", file, children: [] }
    setReadLiterals(route, read)
    return route
  }

  test("true when the file's value differs from the scan or stops being a literal; false when the same or not a page", async () => {
    const off = await page("export const meta = { parents: false };")
    expect(await metaLiteralsChanged([record(off)], [off])).toBe(true)
    expect(await metaLiteralsChanged([record(off, { parents: false })], [off])).toBe(false)
    await writeFile(off, "export const meta = { parents: 'dash' };")
    expect(await metaLiteralsChanged([record(off, { parents: false })], [off])).toBe(true)
    expect(await metaLiteralsChanged([record(off, { parents: "dash" })], [off])).toBe(false)
    await writeFile(off, "export const meta = { title: 'x' };")
    expect(await metaLiteralsChanged([record(off, { parents: false })], [off])).toBe(true)
    await writeFile(off, "const p = false; export const meta = { parents: p };")
    expect(await metaLiteralsChanged([record(off, { parents: false })], [off])).toBe(true)
    expect(await metaLiteralsChanged([record(off)], [join(tmpdir(), "other.tsx")])).toBe(false)
  })

  test("path, alias and redirect count, in the form the scan keeps them", async () => {
    const file = await page(
      'export const meta = { path: "/p/:id", alias: "/q/:id", redirect: { to: "/x", status: 308 } };',
    )
    const read = { path: "/p/:id", alias: ["/q/:id"], redirect: { to: "/x", status: 308 as const } }
    expect(await metaLiteralsChanged([record(file, read)], [file])).toBe(false)
    expect(await metaLiteralsChanged([record(file, { ...read, alias: ["/r/:id"] })], [file])).toBe(true)
    expect(await metaLiteralsChanged([record(file, { path: read.path })], [file])).toBe(true)
    await writeFile(file, "const to = '/x'; export const meta = { redirect: to };")
    expect(await metaLiteralsChanged([record(file, read)], [file])).toBe(true)
  })

  test("a page's hydrate and ssr count, a slot page's and a pathless page's too", async () => {
    const file = await page('export const meta = { hydrate: "full", title: "Docs" };')
    const pathless = { ...record(file), pathless: true as const }
    setReadLiterals(pathless, { hydrate: "full" })
    expect(await metaLiteralsChanged([pathless], [file])).toBe(false)
    setReadLiterals(pathless, {})
    expect(await metaLiteralsChanged([pathless], [file])).toBe(true)
    const owner = record(join(tmpdir(), "owner.tsx"))
    owner.slots = { side: { routes: [record(file, { hydrate: "full", title: "Docs" })], intercepts: [] } }
    expect(await metaLiteralsChanged([owner], [file])).toBe(false)
    await writeFile(file, 'export const meta = { hydrate: "full", title: "Docs", ssr: false };')
    expect(await metaLiteralsChanged([owner], [file])).toBe(true)
  })

  test("the ssr of a folder config counts, its other keys do not", async () => {
    const config = await page('export const meta = { ssr: false, layout: "x" };')
    const below = { ...record(join(tmpdir(), "below.tsx")), folderConfig: [config] }
    setFolderSsr(config, [{ key: "ssr", rest: ": false }" }])
    expect(folderSsr(config)).toBe(false)
    expect(await metaLiteralsChanged([below], [config])).toBe(false)
    await writeFile(config, 'export const meta = { ssr: false, layout: "y" };')
    expect(await metaLiteralsChanged([below], [config])).toBe(false)
    await writeFile(config, 'export const meta = { layout: "y" };')
    expect(await metaLiteralsChanged([below], [config])).toBe(true)
    setFolderSsr(config, [])
    expect(folderSsr(config)).toBeUndefined()
    expect(await metaLiteralsChanged([below], [config])).toBe(false)
  })

  test("parentsOf reads true, false and a name and refuses another value", async () => {
    expect(parentsOf("a.tsx", "export const meta = { parents: true };", "a.tsx")).toBe(true)
    expect(parentsOf("a.tsx", "export const meta = { parents: 'dash' };", "a.tsx")).toBe("dash")
    expect(() => parentsOf("a.tsx", "export const meta = { parents: 1 };", "a.tsx")).toThrow(
      "meta.parents in a.tsx must be true, false or the name of a parent, as a literal",
    )
  })
})

describe("metaLiteralsOf", () => {
  const read = (meta: string) => metaLiteralsOf("about.tsx", `export const meta = ${meta};`, "app/pages/about.tsx")

  test("reads path, alias and redirect, a satisfies or as const after the object included", () => {
    expect(read('{ path: "/p/:id", alias: ["/a", \'/b\'], redirect: "/x" } satisfies PageMeta')).toEqual({
      path: "/p/:id",
      alias: ["/a", "/b"],
      redirect: { to: "/x", status: 307 },
    })
    expect(read('{ alias: "/a", redirect: { to: "/y", status: 301 } } as const')).toEqual({
      alias: ["/a"],
      redirect: { to: "/y", status: 301 },
    })
    expect(read('{ "path": `/t`, other: someCall() }')).toEqual({ path: "/t" })
    expect(read("{ ssr: true }")).toEqual({ ssr: true })
    expect(read('{ ssr: "data-only" }')).toEqual({ ssr: "data-only" })
    expect(read("{ ssr: () => true }")).toEqual({ ssr: null })
  })

  test("a key in a vue script block or after strings holding braces is read", () => {
    const source =
      '<script setup lang="ts">const a = 1;</script>\n<script lang="ts">export const meta = { note: "}{", alias: ["/v"] };</script>'
    expect(metaLiteralsOf("v.vue", source, "app/pages/v.vue")).toEqual({ alias: ["/v"] })
  })

  test("a value of another form fails with one message per key", () => {
    expect(() => read("{ path: base }")).toThrow("meta.path in app/pages/about.tsx must be a literal string")
    expect(() => read("{ path: 3 }")).toThrow("meta.path in app/pages/about.tsx must be a literal string")
    expect(() => read("{ alias: [a, '/b'] }")).toThrow(
      "meta.alias in app/pages/about.tsx must be a literal string or string array",
    )
    expect(() => read("{ alias: [1] }")).toThrow(
      "meta.alias in app/pages/about.tsx must be a literal string or string array",
    )
    expect(() => read("{ alias: `/a${x}` }")).toThrow(
      "meta.alias in app/pages/about.tsx must be a literal string or string array",
    )
    expect(() => read("{ redirect: to }")).toThrow(
      "meta.redirect in app/pages/about.tsx must be a literal string or a literal { to, status } object",
    )
    expect(() => read('{ redirect: { to: "/x", extra: 1 } }')).toThrow(
      "must be a literal string or a literal { to, status } object",
    )
    expect(() => read('{ redirect: { to: "/x", status: 304 } }')).toThrow(
      "meta.redirect in app/pages/about.tsx has status 304; use 301, 302, 303, 307 or 308",
    )
  })

  test("dynamicParams is the literal true or false", () => {
    expect(read("{ dynamicParams: false }")).toEqual({ dynamicParams: false })
    expect(read("{ dynamicParams: true }")).toEqual({ dynamicParams: true })
    for (const value of ["process.env.OPEN", '"false"', "0"])
      expect(() => read(`{ dynamicParams: ${value} }`), value).toThrow(
        "meta.dynamicParams in app/pages/about.tsx must be the literal true or false",
      )
  })

  test("reads rules as a literal object, strings, arrays and nested objects included", () => {
    expect(
      read('{ rules: { swr: 60, headers: { "x-a": "1", y: false }, cors: { origin: ["https://a.test"] } } }'),
    ).toEqual({ rules: { swr: 60, headers: { "x-a": "1", y: false }, cors: { origin: ["https://a.test"] } } })
    expect(read("{ rules: {} }")).toEqual({ rules: {} })
  })

  test("a rules value that is not a literal object fails, naming the first key path that is not literal", () => {
    expect(() => read("{ rules }")).toThrow("meta.rules in app/pages/about.tsx must be a literal object")
    expect(() => read("{ rules: base }")).toThrow("meta.rules in app/pages/about.tsx must be a literal object")
    expect(() => read("{ rules: [1] }")).toThrow("meta.rules in app/pages/about.tsx must be a literal object")
    expect(() => read("{ rules: { ...base } }")).toThrow("meta.rules in app/pages/about.tsx must be a literal object")
    expect(() => read("{ rules: { swr: 60, headers: { x: value } } }")).toThrow(
      "meta.rules.headers.x in app/pages/about.tsx must be a literal",
    )
    expect(() => read("{ rules: { swr: seconds } }")).toThrow("meta.rules.swr in app/pages/about.tsx must be a literal")
    expect(() => read("{ rules: { cors: { origin: [/a/] } } }")).toThrow(
      "meta.rules.cors.origin in app/pages/about.tsx must be a literal",
    )
  })

  test("meta.speculation is refused with the rule to write, and rules: { speculation: false } is read", () => {
    expect(() => read("{ speculation: false }")).toThrow(
      "meta.speculation in app/pages/about.tsx is not a page meta key; write meta.rules: { speculation: false }",
    )
    expect(read("{ rules: { speculation: false } }")).toEqual({ rules: { speculation: false } })
  })

  test("meta.ensureStatic is refused with the rule to write, and rules: { ensureStatic: true } is read", () => {
    expect(() => read("{ ensureStatic: true }")).toThrow(
      "meta.ensureStatic in app/pages/about.tsx is not a page meta key; write meta.rules: { ensureStatic: true }",
    )
    expect(read("{ rules: { ensureStatic: true } }")).toEqual({ rules: { ensureStatic: true } })
  })

  test("meta.stream is refused with the rule to write, and rules: { stream: false } is read", () => {
    expect(() => read("{ stream: true }")).toThrow(
      "meta.stream in app/pages/about.tsx is not a page meta key; write meta.rules: { stream: true }",
    )
    expect(() => read("{ stream: false }")).toThrow(
      "meta.stream in app/pages/about.tsx is not a page meta key; write meta.rules: { stream: false }",
    )
    expect(read("{ rules: { stream: false } }")).toEqual({ rules: { stream: false } })
  })

  test("appLayout and appMiddleware inside rules fail, pointing at the page's own keys", () => {
    expect(() => read('{ rules: { appLayout: "wide" } }')).toThrow(
      "meta.rules of app/pages/about.tsx sets appLayout; set meta.layout or meta.middleware on the page",
    )
    expect(() => read('{ rules: { appMiddleware: ["auth"] } }')).toThrow(
      "meta.rules of app/pages/about.tsx sets appMiddleware; set meta.layout or meta.middleware on the page",
    )
  })

  test("meta.scripts together with meta.rules.scripts fails, and rules: { scripts: false } is read", () => {
    expect(() => read("{ scripts: false, rules: { scripts: false } }")).toThrow(
      "app/pages/about.tsx sets meta.scripts and meta.rules.scripts; set one of them",
    )
    expect(read("{ scripts: false }")).toEqual({})
    expect(read("{ rules: { scripts: false } }")).toEqual({ rules: { scripts: false } })
  })

  test("meta.serverOnly is read as the literal true; another value, or hydrate: islands beside it, fails", () => {
    expect(read("{ serverOnly: true } satisfies PageMeta")).toEqual({ serverOnly: true })
    expect(() => read("{ serverOnly: false }")).toThrow(
      "meta.serverOnly in app/pages/about.tsx must be the literal true",
    )
    expect(() => read("{ serverOnly: on }")).toThrow("meta.serverOnly in app/pages/about.tsx must be the literal true")
    expect(() => read('{ serverOnly: true, hydrate: "islands" }')).toThrow(
      'app/pages/about.tsx sets meta.serverOnly and meta.hydrate: "islands"; an island page already renders on the server only',
    )
    expect(read('{ serverOnly: true, hydrate: "full" }')).toEqual({ serverOnly: true, hydrate: "full" })
  })

  test('meta.hydrate is read as the literal "full" or "islands"; another value fails', () => {
    expect(read('{ hydrate: "islands" } satisfies PageMeta')).toEqual({ hydrate: "islands" })
    expect(read('{ hydrate: "full" }')).toEqual({ hydrate: "full" })
    for (const value of ['"partial"', "true", "mode"])
      expect(() => read(`{ hydrate: ${value} }`)).toThrow(
        'meta.hydrate in app/pages/about.tsx must be the literal "full" or "islands"',
      )
  })

  test("an island page whose meta turns ssr off fails", () => {
    const shown = 'meta.hydrate: "islands" in app/pages/about.tsx needs ssr'
    expect(() => read('{ hydrate: "islands", ssr: false }')).toThrow(`${shown}, but meta.ssr is false`)
    expect(() => read('{ hydrate: "islands", ssr: "data-only" }')).toThrow(`${shown}, but meta.ssr is "data-only"`)
    expect(() => read('{ hydrate: "islands", ssr: (route) => route.query.x !== "1" }')).toThrow(
      `${shown}, but meta.ssr is not the literal true`,
    )
    expect(() => read('{ hydrate: "islands", rules: { ssr: false } }')).toThrow(`${shown}, but meta.rules.ssr is false`)
    expect(read('{ hydrate: "islands", ssr: true }')).toEqual({ hydrate: "islands", ssr: true })
    expect(read('{ hydrate: "full", ssr: false }')).toEqual({ hydrate: "full", ssr: false })
  })

  test("of a pathless page only hydrate and ssr are read", () => {
    expect(
      metaLiteralsOf(
        "(docs).tsx",
        'export const meta = { path: "/x", title: "Docs", rules: rules, hydrate: "full", ssr: false };',
        "app/pages/(docs).tsx",
        true,
      ),
    ).toEqual({ hydrate: "full", ssr: false })
  })

  test("meta.redirect together with meta.rules.redirect fails", () => {
    expect(() => read('{ redirect: "/x", rules: { redirect: "/y" } }')).toThrow(
      "app/pages/about.tsx sets meta.redirect and meta.rules.redirect; set one of them",
    )
    expect(read('{ redirect: "/x", rules: { swr: 60 } }')).toEqual({
      redirect: { to: "/x", status: 307 },
      rules: { swr: 60 },
    })
  })
})

describe("serverPageOf", () => {
  const of = (source: string) => serverPageOf("terms.tsx", source, "app/pages/terms.tsx")
  const component = "\nexport default function Terms() { return <p />; }"

  test("reads the whole meta as a literal", () => {
    expect(
      of(
        `import "./terms.css";\nimport "../side.ts";\nimport { readFileSync } from "node:fs";\nexport const meta = { serverOnly: true, layout: "wide", pageTransition: { name: "fade" } } satisfies PageMeta;${component}`,
      ),
    ).toEqual({ serverOnly: true, layout: "wide", pageTransition: { name: "fade" } })
  })

  test("a meta value that is not a literal, or a spread, fails naming its key", () => {
    expect(() => of(`export const meta = { serverOnly: true, middleware: [check] };${component}`)).toThrow(
      "meta.middleware of the server-only page app/pages/terms.tsx must be a literal; the client build holds its meta as written, so put the page's middleware in a _meta.ts of its folder",
    )
    expect(() => of(`export const meta = { serverOnly: true, pageTransition: fade };${component}`)).toThrow(
      /meta\.pageTransition of the server-only page app\/pages\/terms\.tsx must be a literal; the client build holds its meta as written(?!,)/,
    )
    expect(() => of(`export const meta = { ...base, serverOnly: true };${component}`)).toThrow(
      "meta of the server-only page app/pages/terms.tsx must be a literal object; the client build holds it as written",
    )
  })

  test("an export other than the component and meta fails", () => {
    expect(() => of(`export const meta = { serverOnly: true };\nexport const search = {};${component}`)).toThrow(
      "app/pages/terms.tsx is a server-only page and exports search; a server-only page exports only its component, meta, reads and entries",
    )
  })

  test("it may export reads and entries", () => {
    for (const more of ["reads = {}", "entries = []"])
      expect(of(`export const meta = { serverOnly: true };\nexport const ${more};${component}`)).toEqual({
        serverOnly: true,
      })
  })

  test("ssr turned off in meta or its rules fails", () => {
    expect(() => of(`export const meta = { serverOnly: true, ssr: false };${component}`)).toThrow(
      "app/pages/terms.tsx sets meta.serverOnly and meta.ssr: false; a server-only page is its server render",
    )
    expect(() => of(`export const meta = { serverOnly: true, rules: { ssr: "data-only" } };${component}`)).toThrow(
      'app/pages/terms.tsx sets meta.serverOnly and meta.rules.ssr: "data-only"; a server-only page is its server render',
    )
  })
})

describe("pageRules", () => {
  const record = (path: string, extra: Partial<RouteRecord> = {}): RouteRecord => ({
    name: "r",
    path,
    file: "/app/app/pages/r.tsx",
    redirect: { to: "/x", status: 307 },
    children: [],
    ...extra,
  })
  const ruleOnly = (path: string, extra: Partial<RouteRecord>): RouteRecord => ({
    name: "r",
    path,
    file: "/app/app/pages/r.tsx",
    children: [],
    ...extra,
  })

  test("a path and its aliases become rule patterns, params as written", () => {
    expect(pageRules([record("/old", { aliases: ["/older"] })])).toEqual({
      "/old": { redirect: { to: "/x", status: 307 } },
      "/older": { redirect: { to: "/x", status: 307 } },
    })
    expect(Object.keys(pageRules([record("/u/:id/e")]))).toEqual(["/u/:id/e"])
    expect(Object.keys(pageRules([record("/docs/**:path")]))).toEqual(["/docs/**:path"])
    expect(Object.keys(pageRules([record("/users/:id?")]))).toEqual(["/users/:id?"])
    expect(Object.keys(pageRules([record("/:lang?/about")]))).toEqual(["/:lang/about", "/about"])
    expect(Object.keys(pageRules([record("/")]))).toEqual(["/"])
  })

  test("a segment mixing text and a param cannot be a rule", () => {
    expect(() => pageRules([record("/shop/:a-:b")], "/app")).toThrow(
      "meta.redirect in app/pages/r.tsx: the path /shop/:a-:b has a segment mixing text and a param",
    )
  })

  test("meta.rules is a rule under the path and aliases, joined with the page's redirect", () => {
    expect(pageRules([ruleOnly("/news", { rules: { swr: 60 }, aliases: ["/n/:id"] })])).toEqual({
      "/news": { swr: 60 },
      "/n/:id": { swr: 60 },
    })
    expect(pageRules([record("/old", { rules: { headers: { a: "1" } } })])).toEqual({
      "/old": { headers: { a: "1" }, redirect: { to: "/x", status: 307 } },
    })
    expect(() => pageRules([ruleOnly("/shop/:a-:b", { rules: { swr: 1 } })], "/app")).toThrow(
      "meta.rules in app/pages/r.tsx: the path /shop/:a-:b has a segment mixing text and a param",
    )
  })

  test("a page without redirect adds none", () => {
    expect(pageRules([{ name: "r", path: "/r", file: "/r.tsx", children: [] }])).toEqual({})
  })
})

test("shellLiteralsOf reads what a shell holds, null for a key that is not a literal, and open for a meta it cannot list", () => {
  const read = (source: string) => shellLiteralsOf("/app/pages/a.ts", source, "app/pages/a.ts")
  expect(read('export const meta = { ssr: false, head: { title: "A" }, layout: false, middleware: auth }')).toEqual({
    head: { title: "A" },
    layout: false,
  })
  const call = read('export const meta = { head: { title: t("a") }, document: name }')
  expect(call).toEqual({ head: null, document: null })
  expect(unreadShellKeys(call)).toEqual(["meta.head", "meta.document"])
  const spread = read('export const meta = { ...base, head: { title: "A" } }')
  expect(spread).toEqual({ open: "a spread in meta", head: { title: "A" } })
  expect(unreadShellKeys(spread)).toEqual(["a spread in meta"])
  const all = 'head: { title: "A" }, layout: false, document: "embed", scripts: true'
  expect(unreadShellKeys(read(`export const meta = { ${all}, ...base }`))).toEqual(["a spread in meta"])
  expect(unreadShellKeys(read(`export const meta = { ...base, ${all} }`))).toEqual([])
  expect(unreadShellKeys(read("export const meta = pageMeta()"))).toEqual(["meta"])
  expect(unreadShellKeys(read("export default () => 1"))).toEqual([])
})

test("a literal before a spread is not in the shell, as the spread may replace it, and one after it is", () => {
  const read = (source: string) => shellLiteralsOf("/app/pages/a.ts", source, "app/pages/a.ts")
  const folder = { scripts: false, layout: false }
  const before = read('export const meta = { scripts: true, document: "embed", ...base }')
  expect(mergeShellLiterals([before])).toEqual({})
  expect(mergeShellLiterals([folder, before])).toEqual({ layout: false })
  const after = read("export const meta = { scripts: false, ...base, scripts: true }")
  expect(mergeShellLiterals([folder, after])).toEqual({ scripts: true, layout: false })
})
