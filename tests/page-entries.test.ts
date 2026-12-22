import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "./utils/app.ts"
import { serverCode } from "./utils/file-only.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const PUBLIC_TEXT = /\.(?:m?js|json|map|html|txt)$/

const listing = (list: string, more: string, marker: string) => `import { param, read, searchParam } from "hamur/app";
import { getItem, ${list} } from "#server";
export const entries = ${list};
export const reads = { item: read(getItem, { id: param("id"), page: searchParam("page") }) };
${more}
export default ({ id }) => "${marker} " + id;`

const files = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/open/[id].ts": listing("listOpen", "", "open-page-marker"),
  "app/pages/closed/[id].ts": listing(
    "listClosed",
    "export const meta = { dynamicParams: false };",
    "closed-page-marker",
  ),
  "app/pages/guarded/[id].ts": listing(
    "listGuarded",
    "export const meta = { dynamicParams: false };",
    "guarded-page-marker",
  ),
  "app/pages/wrong.ts": `import { listOpen } from "#server";
export default () => String(typeof listOpen);`,
  "server/items.ts": `import { defineHandler, std } from "hamur/server";
export const getItem = defineHandler({ method: "GET", input: std.object({ id: std.string(), page: std.optional(std.string()) }), handler: ({ id, page }) => id + " page " + (page ?? "1") });
const entries = () => ["alpha-param", "beta-param"].map((id) => ({ params: { id }, cacheKey: "list-body-marker" }));
export const listOpen = defineHandler({ method: "GET", handler: () => [{ id: "alpha-param" }, { id: "alpha-param", page: "2" }] });
export const listClosed = defineHandler({ method: "GET", handler: entries });
export const listGuarded = defineHandler({ method: "GET", handler: entries });`,
  "server/index.ts": `export { getItem, listClosed, listGuarded, listOpen } from "./items.ts";`,
}

const idOf = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
const LISTS = ["listOpen", "listClosed", "listGuarded"]

const sentBy = async (root: string) => {
  const dir = join(root, ".output/public")
  const found = new Map<string, string>()
  for await (const file of new Bun.Glob("**/*").scan({ cwd: dir, dot: true }))
    if (PUBLIC_TEXT.test(file)) found.set(file.replaceAll("\\", "/"), await Bun.file(join(dir, file)).text())
  return found
}

let app: FakeApp
let sent: Map<string, string>
let server: { default: { fetch(request: Request): Promise<Response> } }

beforeAll(async () => {
  app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({ framework: "fake", preset: "bun", logLevel: "silent", build: { sourcemap: { client: "linked" } }, routeRules: { "/guarded/**": { basicAuth: { username: "admin", password: "a-literal-password" } } } }));`,
  )
  await build(await createContext({ rootDir: app.root }))
  sent = await sentBy(app.root)
  server = (await import(join(app.root, ".output/server/index.mjs"))) as typeof server
}, 180_000)
afterAll(() => app?.cleanup())

const ask = (path: string, accept = "application/json") =>
  server.default.fetch(new Request(`http://localhost${path}`, { headers: { accept } }))
const filesWith = (text: string) => [...sent].flatMap(([file, content]) => (content.includes(text) ? [file] : []))

test("a handler a page names in entries answers no request, also when other client code imports it", async () => {
  for (const name of LISTS) expect([name, (await ask(`/_hamur/fn/${idOf(name)}`)).status]).toEqual([name, 404])
  const input = encodeURIComponent(JSON.stringify({ id: "alpha-param" }))
  expect((await ask(`/_hamur/fn/${idOf("getItem")}?input=${input}`)).status).not.toBe(404)
})

test("no file the browser can fetch holds the id or the code of such a handler", () => {
  expect(sent.size).toBeGreaterThan(5)
  expect([...sent.keys()].some((file) => file.endsWith(".map"))).toBe(true)
  for (const name of LISTS) expect([name, filesWith(idOf(name))]).toEqual([name, []])
  expect(filesWith("list-body-marker")).toEqual([])
  expect(filesWith(idOf("getItem")).length).toBeGreaterThan(0)
})

test("no script and no source map names a param of the list", () => {
  const code = [...sent].filter(([file]) => /\.(?:m?js|map)$/.test(file))
  expect(code.filter(([, text]) => /alpha-param|beta-param/.test(text)).map(([file]) => file)).toEqual([])
})

test("what the browser reads names only the paths of the pages no access rule covers", () => {
  const params = [...sent.keys()].filter((file) => file.includes("/params/"))
  expect(params.map((file) => file.split("/").at(-1))).toEqual(["closed-id.json"])
  expect(filesWith("/guarded/alpha-param").filter((file) => !file.startsWith("guarded/"))).toEqual([])
})

test("each listed path has its payload file, and a listed query its own", () => {
  expect(sent.get("open/alpha-param/_payload.json")).toContain("alpha-param page 1")
  expect(sent.get("open/alpha-param/_search/page~3D2/_payload.json")).toContain("alpha-param page 2")
  expect(sent.get("closed/beta-param/_payload.json")).toContain("beta-param page 1")
})

test("a page whose every path is written leaves the server bundle, one that may show another param stays", async () => {
  const report = (await Bun.file(join(app.root, ".output/report.json")).json()) as {
    routes: Array<{ path: string; serverModule: boolean }>
  }
  const kept = Object.fromEntries(report.routes.map(({ path, serverModule }) => [path, serverModule]))
  expect(kept).toMatchObject({ "/closed/:id": false, "/open/:id": true })
  const code = await serverCode(app.root)
  expect(code).not.toContain("closed-page-marker")
  expect(code).toContain("open-page-marker")
  expect((await ask("/closed/gamma-param", "text/html")).status).toBe(404)
  const other = await ask("/open/gamma-param", "text/html")
  expect(other.status).toBe(200)
  expect(await other.text()).toContain("open-page-marker gamma-param")
})

const LISTED = `export const entries = [
    // the first
    { params: { id: "list-param-one" }, cacheKey: undefined },
    { params: { id: /* the second */ "list-param-two" } },
  ]`
const SCRIPTS = {
  indented: `<script lang="ts">
  import type { Entries } from "../../types.ts"
  ${LISTED} satisfies Entries
</script>`,
  commented: `<script lang="ts">
  /* the paths */ ${LISTED} as const
</script>`,
  generic: `<script lang="ts" generics="T extends Record<string, string>">
  ${LISTED}
</script>`,
}
const SFC_PAGES: Record<string, Record<string, string>> = {
  vue: {
    "app/pages/index.vue": "<template><p>home</p></template>",
    "app/pages/indented/[id].vue": `${SCRIPTS.indented}\n<template><p>indented-page-marker</p></template>`,
    "app/pages/commented/[id].vue": `${SCRIPTS.commented}\n<template><p>commented-page-marker</p></template>`,
    "app/pages/generic/[id].vue": `${SCRIPTS.generic.replace("generics", "generic")}\n<template><p>generic-page-marker</p></template>`,
    "app/pages/both/[id].vue": `${SCRIPTS.indented}
<script setup lang="ts">
const shown = "both-page-marker"
</script>
<template><p>{{ shown }}</p></template>`,
  },
  svelte: {
    "app/pages/index.svelte": "<p>home</p>",
    "app/pages/indented/[id].svelte": `${SCRIPTS.indented.replace("<script", "<script module")}\n<p>indented-page-marker</p>`,
    "app/pages/commented/[id].svelte": `${SCRIPTS.commented.replace("<script", "<script module")}\n<p>commented-page-marker</p>`,
    "app/pages/generic/[id].svelte": `${SCRIPTS.generic.replace("<script", "<script module")}\n<p>generic-page-marker</p>`,
    "app/pages/both/[id].svelte": `${SCRIPTS.indented.replace("<script", "<script module")}
<script lang="ts">
  const shown = "both-page-marker"
</script>
<p>{shown}</p>`,
  },
}

test.each(Object.keys(SFC_PAGES))(
  "the list in a script block of a %s page is in no script and no source map, and the page still renders",
  async (framework) => {
    const pages = SFC_PAGES[framework]!
    const { root, cleanup } = await createApp(
      { ...pages, "app/types.ts": "export type Entries = Array<{ params: { id: string }; cacheKey?: string }>;" },
      `import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({ framework: "${framework}", preset: "bun", logLevel: "silent", build: { sourcemap: { client: "linked" } } }));`,
    )
    try {
      await linkPackages(root)
      await build(await createContext({ rootDir: root }))
      const files = [...(await sentBy(root))]
      const code = files.filter(([file]) => /\.(?:m?js|map)$/.test(file))
      expect(code.some(([file]) => file.endsWith(".map"))).toBe(true)
      expect(code.filter(([, text]) => text.includes("list-param-")).map(([file]) => file)).toEqual([])
      for (const name of ["indented", "commented", "generic", "both"]) {
        expect(code.some(([file, text]) => file.endsWith(".js") && text.includes(`${name}-page-marker`))).toBe(true)
        const html = await Bun.file(join(root, `.output/public/${name}/list-param-one/index.html`)).text()
        expect(html).toContain(`${name}-page-marker`)
      }
    } finally {
      await cleanup()
    }
  },
  180_000,
)
