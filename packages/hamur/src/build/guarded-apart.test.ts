import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { join, relative } from "node:path"
import { createApp, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { posixOutput } from "../../../../tests/utils/paths.ts"
import { underAccessRule } from "../presets/rule-files.ts"
import { accessRuleOf, type RouteRuleTable } from "../shared/route-rules.ts"
import { parse } from "../shared/serialize.ts"
import { build } from "./build.ts"
import { createContext, type HamurContext } from "./context.ts"
import { fileAddress, guardedApart } from "./guarded-apart.ts"
import { serverEntryOptions } from "./modules/server-entry.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const cleanups: Array<() => Promise<unknown>> = []
const seeds = globalThis as unknown as { __guardedPages?: { rows: string; shared: string; names: string[] } }
afterEach(async () => {
  delete seeds.__guardedPages
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const basicAuth = { username: "admin", password: "a-literal-password" }
const ipRestriction = { deny: ["0.0.0.0/0", "::/0"] }

const apartOf = (routeRules: Record<string, unknown>, app: Record<string, unknown> = {}, dev = false) =>
  guardedApart({
    options: { dev, app: { buildAssetsDir: "/_hamur/", cdnURL: "", caseSensitive: true, ...app } },
    routeRules,
  } as unknown as HamurContext)

test("a path is guarded apart from a file without its rule, not from one with the same credentials", () => {
  const part = "/_hamur/payload/x.json"
  const some = apartOf({ "/admin/**": { basicAuth }, "/office/**": { ipRestriction } })
  expect(some.path("/admin/a", part)).toBe(true)
  expect(some.path("/admin/a/_payload.json", part)).toBe(true)
  expect(some.path("/office/a", part)).toBe(true)
  expect(some.path("/open", part)).toBe(false)
  expect(some.path("/admin/a", "/admin/b")).toBe(false)
  expect(apartOf({ "/**": { basicAuth } }).path("/admin/a", part)).toBe(false)
  const two = apartOf({ "/**": { basicAuth }, "/admin/**": { ipRestriction } })
  expect([two.path("/admin/a", part), two.path("/open", part)]).toEqual([true, false])
  expect(apartOf({}).path("/admin/a", part)).toBe(false)
})

test("with app.cdnURL a file below app.buildAssetsDir has no rule, and is not guarded itself", () => {
  const site = apartOf({ "/**": { basicAuth } }, { cdnURL: "https://cdn.example.com/" })
  expect(site.path("/admin/a", "/_hamur/payload/x.json")).toBe(true)
  expect(site.path("/_hamur/app.js", "/sw.js")).toBe(false)
  expect(site.path("/admin/a", "/sw.js")).toBe(false)
})

test("under app.caseSensitive false a path and a page are guarded in any case, and exactly by default", () => {
  const file = "/_hamur/params/x/a.json"
  const rules = { "/admin/**": { basicAuth }, "/team/:name([a-z]+)": { basicAuth } }
  for (const caseSensitive of [true, false]) {
    const apart = apartOf(rules, { caseSensitive })
    for (const path of ["/Admin/a", "/ADMIN/a/_payload.json", "/Team/ann", "/team/ANN"])
      expect([path, apart.path(path, file)]).toEqual([path, !caseSensitive])
    expect([apart.path("/admin/a", file), apart.path("/Open/a", file), apart.path("/Team/a1", file)]).toEqual([
      true,
      false,
      false,
    ])
    expect(apart.pattern(["/Admin/:customer"], file)).toBe(!caseSensitive)
  }
  const site = { "/**": { basicAuth } }
  expect(apartOf(site, { caseSensitive: false }).path("/Admin/a", file)).toBe(false)
})

test("a platform's rules read an access rule in any case under app.caseSensitive false", () => {
  const under = (caseSensitive: boolean) =>
    underAccessRule({ options: { app: { caseSensitive } }, routeRules: { "/admin/**": { basicAuth } } } as never)
  expect([under(true)("/Admin/old"), under(false)("/Admin/old"), under(false)("/open")]).toEqual([false, true, false])
})

describe("the patterns of a page", () => {
  const params = "/_hamur/params/x/clients-client.json"
  const clients = (routeRules: Record<string, unknown>, pages = ["/clients/:client"], app = {}) =>
    apartOf(routeRules, app).pattern(pages, params)

  test("a wider, an equal and a narrower key may cover the page; one of another path does not", () => {
    for (const key of ["/clients/**", "/clients/*", "/clients/:id", "/clients/acme", "/clients/acme.html"])
      expect([key, clients({ [key]: { basicAuth } })]).toEqual([key, true])
    for (const key of ["/admin/**", "/clients", "/clients/*/orders", "/"])
      expect([key, clients({ [key]: { basicAuth } })]).toEqual([key, false])
    expect(clients({ "/clients/**": { ipRestriction } })).toBe(true)
    expect(clients({ "/clients/**": { headers: { a: "b" } } })).toBe(false)
    expect(clients({})).toBe(false)
  })

  test("an alias, an optional param, a catch-all and a mixed segment are read too", () => {
    const rules = { "/team/**": { basicAuth } }
    expect(clients(rules)).toBe(false)
    expect(clients(rules, ["/clients/:client", "/team/:client"])).toBe(true)
    expect(clients(rules, ["/:lang?/team/:client"])).toBe(true)
    expect(clients(rules, ["/**:path"])).toBe(true)
    expect(clients({ "/docs": { basicAuth } }, ["/docs/**:path"])).toBe(false)
    expect(clients({ "/docs": { basicAuth } }, ["/docs/**:path?"])).toBe(true)
    expect(clients({ "/p-1": { basicAuth } }, ["/p-:id"])).toBe(true)
  })

  test("a key with a method or a condition counts", () => {
    expect(clients({ "POST /clients/**": { basicAuth } })).toBe(true)
    expect(clients({ "/clients/**": [{ when: { has: [{ type: "query", key: "a" }] }, basicAuth }] })).toBe(true)
  })

  test("under a rule for the whole site the file has the page's rule, except with app.cdnURL or other credentials", () => {
    const site = { "/**": { basicAuth } }
    expect(clients(site)).toBe(false)
    expect(clients(site, undefined, { cdnURL: "https://cdn.example.com/" })).toBe(true)
    expect(clients({ ...site, "/clients/**": { basicAuth: { username: "b", password: "another-password" } } })).toBe(
      true,
    )
    expect(clients({ ...site, "/clients/**": { ipRestriction } })).toBe(true)
  })
})

test("the browser's record of a dynamicParams = false page says document where an access rule may cover it", async () => {
  const recordOf = async (extra: Record<string, unknown>, dev: boolean) => {
    const app = await createApp(pages, config("bun", { "/admin/**": { basicAuth } }, extra))
    cleanups.push(() => app.cleanup())
    const hamur = await createContext({ rootDir: app.root, dev })
    return /fixedParams: [^,\n]+/.exec(await hamur.vfs.source("#hamur/routes", "client"))?.[0]
  }
  expect(await recordOf({}, false)).toBe('fixedParams: "document"')
  expect(await recordOf({}, true)).toBe('fixedParams: "document"')
  expect(await recordOf({ ssr: false, app: { history: "hash" } }, false)).toBe("fixedParams: true")
})

test("the client entry ships the document check, and the speculation rules name the page, only for a page an access rule may cover", async () => {
  const entryOf = async (routeRules: Record<string, unknown>, app: Record<string, unknown>, files = pages) => {
    const made = await createApp(files, config("bun", routeRules, { app }))
    cleanups.push(() => made.cleanup())
    const hamur = await createContext({ rootDir: made.root })
    return {
      ships: posixOutput(await hamur.vfs.source("#hamur/client-entry", "client")).includes(
        "app/navigator/document-routes.ts",
      ),
      pages: serverEntryOptions(hamur).options.filter((line) => line.startsWith("documentPages")),
    }
  }
  const speculationRules = { prefetch: "moderate" }
  const guarded = { "/admin/a": { basicAuth } }
  expect(await entryOf(guarded, { speculationRules })).toEqual({
    ships: true,
    pages: ['documentPages: ["/admin/:customer"]'],
  })
  const matched = Object.fromEntries([
    ...Object.entries(pages).map(([name, text]) => [name.replace("[customer]", "[customer=integer]"), text]),
    ["app/params/integer.ts", "export const match = (value) => /^\\d+$/.test(value);"],
  ]) as typeof pages
  expect((await entryOf(guarded, { speculationRules }, matched)).pages).toEqual(['documentPages: ["/admin/:customer"]'])
  expect(await entryOf(guarded, {})).toEqual({ ships: true, pages: [] })
  expect(await entryOf({ "/office/**": { basicAuth } }, { speculationRules })).toEqual({ ships: false, pages: [] })
})

test("fileAddress encodes each segment", () => {
  expect([fileAddress("a b/ç.txt"), fileAddress("/x/y.txt")]).toEqual(["/a%20b/%C3%A7.txt", "/x/y.txt"])
})

const pages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/open/[slug].ts": `import { read } from "hamur/app";
import { getShared } from "#server";
export const reads = { open: read(getShared) };
export default () => "<h1>open</h1>";`,
  "app/pages/admin/[customer].ts": `import { read } from "hamur/app";
import { getRows, listCustomers } from "#server";
export const entries = listCustomers;
export const meta = { dynamicParams: false };
export const reads = { customer: read(getRows) };
export default () => "<h1>customer</h1>";`,
  "server/index.ts": `export { getRows, getShared, listCustomers } from "./rows.ts";\n`,
  "server/rows.ts": `import { defineHandler } from "hamur/server";
export const getShared = defineHandler({ method: "GET", handler: () => ({ rows: globalThis.__guardedPages?.shared }) });
export const getRows = defineHandler({ method: "GET", handler: () => ({ rows: globalThis.__guardedPages?.rows }) });
export const listCustomers = defineHandler({ method: "GET", handler: () => (globalThis.__guardedPages?.names ?? []).map((customer) => ({ customer })) });
`,
}
const config = (preset: string, routeRules: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => (${JSON.stringify({ framework: "fake", preset, routeRules, ...extra })}));`

async function built(files: Record<string, string>, source: string): Promise<FakeApp> {
  const app = await createApp(files, source)
  cleanups.push(() => app.cleanup())
  await build(await createContext({ rootDir: app.root }))
  return app
}

async function filesOf(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split("\\").join("/"))
    .toSorted()
}

describe("what a build writes of a page under an access rule", () => {
  const rows = "t".repeat(20_000)
  const seed = (names: string[]) => (seeds.__guardedPages = { rows, shared: rows, names })
  const paramsFiles = async (root: string) =>
    (await filesOf(join(root, ".output/public"))).filter((name) => name.startsWith("_hamur/params/"))
  const outputOf = async (root: string) => {
    const dir = join(root, ".output/public")
    return {
      parts: (await filesOf(dir)).filter((name) => name.startsWith("_hamur/payload/")),
      payload: async (page: string) =>
        parse(await Bun.file(join(dir, page, "_payload.json")).text()) as {
          data: Record<string, unknown>
          reads: Record<string, unknown>
          parts?: Record<string, Record<string, string>>
        },
      html: (page: string) => Bun.file(join(dir, page, "index.html")).text(),
    }
  }

  for (const [key, rule] of Object.entries({ basicAuth: { basicAuth }, ipRestriction: { ipRestriction } })) {
    const rules = { "/admin/**": { ...rule, prerender: true } }

    test(`two pages under ${key} keep their data in their own files, and their param sets are in the server alone`, async () => {
      seed(["a", "b"])
      const { root } = await built(pages, config("bun", rules))
      const out = await outputOf(root)
      expect(out.parts).toEqual([])
      expect(await paramsFiles(root)).toEqual([])
      expect(await Bun.file(join(root, ".output/server/index.mjs")).text()).toContain(
        JSON.stringify(
          JSON.stringify({ fixedParams: { "admin-customer": { names: ["customer"], sets: [["a"], ["b"]] } } }),
        ),
      )
      for (const page of ["admin/a", "admin/b"]) {
        const { reads, parts } = await out.payload(page)
        expect([page, parts, reads]).toEqual([page, undefined, { "admin-customer": { customer: { rows } } }])
        expect(await out.html(page)).toContain(rows)
        expect(await out.html(page)).not.toContain("_hamur/payload/")
      }
    }, 60_000)
  }

  test("changing only entries moves the params files for prerendered and live pages", async () => {
    seed(["a"])
    const { root } = await built(pages, config("bun", { "/admin/**": { prerender: true } }))
    const payload = (html: string) =>
      parse(html.match(/id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!) as { buildId: string; paramsId: string }
    const snapshot = async () => {
      const { buildId, paramsId } = payload(await (await outputOf(root)).html("admin/a"))
      expect(paramsId).toMatch(/^[a-f0-9]{16}$/)
      expect(await paramsFiles(root)).toEqual([`_hamur/params/${paramsId}/admin-customer.json`])
      return { buildId, paramsId }
    }
    const before = await snapshot()
    seed(["a", "b"])
    await build(await createContext({ rootDir: root }))
    const after = await snapshot()
    expect(after.buildId).toBe(before.buildId)
    expect(after.paramsId).not.toBe(before.paramsId)
    const served = await serveOutput(root, "bun")
    cleanups.push(served.stop)
    const live = await fetch(served.origin + "/", { headers: { accept: "text/html" } })
    expect(payload(await live.text()).paramsId).toBe(after.paramsId)
  }, 120_000)

  test("under a rule for the whole site the param sets are a file, which has the page's rule", async () => {
    seed(["a", "b"])
    const rules = { "/**": { basicAuth }, "/admin/**": { prerender: true } }
    expect(await paramsFiles((await built(pages, config("bun", rules))).root)).toHaveLength(1)
  }, 60_000)

  test("under app.caseSensitive false a rule in another case than the page's folder keeps its param sets off the public files", async () => {
    seed(["a", "b"])
    const upper = Object.fromEntries(
      Object.entries(pages).map(([name, text]) => [name.replace("pages/admin/", "pages/Admin/"), text]),
    )
    const rules = { "/admin/**": { basicAuth } }
    for (const caseSensitive of [true, false]) {
      const { root } = await built(upper, config("bun", rules, { app: { caseSensitive } }))
      expect([caseSensitive, (await paramsFiles(root)).length]).toEqual([caseSensitive, caseSensitive ? 1 : 0])
    }
  }, 120_000)

  test("two public pages share a part that a guarded page with the same data does not name; one of each writes none", async () => {
    seed(["a"])
    const rules = { "/admin/**": { basicAuth, prerender: true } }
    const shared = await outputOf(
      (await built(pages, config("bun", rules, { prerender: { routes: ["/open/a", "/open/b"] } }))).root,
    )
    expect(shared.parts).toHaveLength(1)
    for (const page of ["open/a", "open/b"]) expect((await shared.payload(page)).parts).toBeDefined()
    expect((await shared.payload("admin/a")).parts).toBeUndefined()
    expect(await shared.html("admin/a")).toContain(rows)
    const alone = await outputOf(
      (await built(pages, config("bun", rules, { prerender: { routes: ["/open/a"] } }))).root,
    )
    expect(alone.parts).toEqual([])
  }, 120_000)

  test("under a rule for the whole site the part is written, and with app.cdnURL it is not", async () => {
    seed(["a", "b"])
    const rules = { "/**": { basicAuth }, "/admin/**": { prerender: true } }
    const { root } = await built(pages, config("bun", rules))
    expect((await outputOf(root)).parts).toHaveLength(1)
    const cdn = config("bun", rules, { app: { cdnURL: "https://cdn.example.com/" } })
    expect((await outputOf((await built(pages, cdn)).root)).parts).toEqual([])
  }, 120_000)
})

describe("no public file and no answer without credentials holds what is behind an access rule", () => {
  const DATA = "marker-of-guarded-data"
  const PAGE = "marker-of-guarded-page"
  const FILE = "marker-of-guarded-file"
  const MARKERS = [DATA, PAGE, FILE]
  const routeRules: RouteRuleTable = {
    "/admin/**": { basicAuth, prerender: true },
    "/office/**": { ipRestriction },
  }
  const files = {
    ...pages,
    "app/sw.ts": `import { precache } from "#hamur/service-worker";\nprecache();\n`,
    [`public/admin/${FILE}.pdf`]: DATA,
    [`public/office/${FILE}.txt`]: DATA,
    "public/open.txt": "open",
  }
  const source = (preset: string) =>
    config(preset, routeRules, {
      prerender: { routes: ["/", "/open/a", "/open/b"] },
      app: { speculationRules: { prefetch: "moderate" } },
    })
  const holding = (text: string) => MARKERS.filter((marker) => text.includes(marker))

  async function sweep(root: string, dir: string, ask: (path: string) => Promise<string>) {
    const ruleOf = accessRuleOf(routeRules, true)
    const names = await filesOf(join(root, dir))
    expect(names).toContain("sw.js")
    const found: string[] = []
    for (const name of names) {
      const address = fileAddress(name)
      const answered = holding((await ask(address)).replaceAll(address, ""))
      if (answered.length) found.push(`${address} answers ${answered}`)
      if (ruleOf(address)) continue
      const held = holding(`${name}\n${await Bun.file(join(root, dir, name)).text()}`)
      if (held.length) found.push(`${name} holds ${held}`)
    }
    for (const path of [
      "/",
      "/open/c",
      `/admin/${PAGE}-1`,
      "/admin/unlisted",
      `/admin/${FILE}.pdf`,
      `/office/${FILE}.txt`,
    ]) {
      const answered = holding((await ask(path)).replaceAll(path, ""))
      if (answered.length) found.push(`${path} answers ${answered}`)
    }
    expect(found).toEqual([])
    return names
  }
  const seed = () =>
    (seeds.__guardedPages = {
      rows: DATA.repeat(100),
      shared: "s".repeat(2000),
      names: [`${PAGE}-1`, `${PAGE}-2`],
    })

  test("on bun", async () => {
    seed()
    const { root } = await built(files, source("bun"))
    expect(await Bun.file(join(root, `.output/public/admin/${PAGE}-1/index.html`)).text()).toContain(DATA)
    const served = await serveOutput(root, "bun")
    cleanups.push(served.stop)
    await sweep(root, ".output/public", async (path) => (await fetch(`${served.origin}${path}`)).text())
  }, 120_000)

  test("on vercel", async () => {
    seed()
    const { root } = await built(files, source("vercel"))
    const handler = (await import(join(root, ".vercel/output/functions/__hamur.func/index.mjs"))).default
    const server = createServer(handler).listen(0, "127.0.0.1")
    await new Promise((resolve) => server.once("listening", resolve))
    cleanups.push(() => new Promise((resolve) => server.close(resolve)))
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const names = await sweep(root, ".vercel/output/static", async (path) => (await fetch(`${origin}${path}`)).text())
    expect(names.filter((name) => /^(?:admin|office)\//.test(name))).toEqual([])
  }, 120_000)

  test("on cloudflare", async () => {
    seed()
    const { root } = await built(files, source("cloudflare"))
    const worker = (await import(join(root, ".output/server/index.mjs"))).default as {
      fetch(request: Request, env: unknown, context: unknown): Promise<Response>
    }
    const env = { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } }
    const context = { waitUntil() {}, passThroughOnException() {} }
    const names = await sweep(root, ".output/public", async (path) =>
      (await worker.fetch(new Request(`http://localhost${path}`), env, context)).text(),
    )
    expect(names.filter((name) => /^(?:admin|office)\//.test(name))).toEqual([])
  }, 120_000)
})
