import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { routePageScripts } from "./page-script-report.ts"

let root: string
const at = (file: string) => join(root, file)

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-page-script-report-")))
  await mkdir(at("app/pages"), { recursive: true })
  await writeFile(at("app/pages/bare.ts"), "export const meta = { layout: false }\n")
  await writeFile(at("app/pages/plain.ts"), 'export const meta = { layout: "plain" }\n')
  for (const name of ["index", "none"]) await writeFile(at(`app/pages/${name}.ts`), "export default 1\n")
})
afterAll(() => rm(root, { recursive: true, force: true }))

const script = (name: string) => `hamur-query:app/components/${name}.ts?script`
const record = (name: string, path: string): RouteRecord => ({
  name,
  path,
  file: join("app/pages", `${name}.ts`),
  children: [],
})

test("a folder layout contributes scripts unless the page overrides it", async () => {
  const folder = at("app/pages/_meta.ts")
  await writeFile(folder, 'export const meta = { layout: "shop" }')
  const shop = at("app/layouts/shop.ts")
  const hamur = {
    options: { rootDir: root },
    routes: ["index", "bare", "plain"].map((name) => ({
      ...record(name, "/" + name),
      file: at("app/pages/" + name + ".ts"),
      folderConfig: [folder],
    })),
    layouts: [{ name: "shop", file: shop }],
  } as unknown as HamurContext
  const metafile = {
    inputs: { [shop]: { bytes: 0, imports: [{ path: script("cart"), kind: "import-statement" }] } },
    outputs: {},
  } as unknown as Bun.BuildMetafile
  const sources = new Map([[at("app/components/cart.ts"), "/cart.js"]])
  expect(await routePageScripts(hamur, metafile, sources)).toEqual({
    index: [{ source: "app/components/cart.ts", url: "/cart.js" }],
  })
})

test("a route counts the page scripts its page, its layout and the files they import reach, each once", async () => {
  const routes = ["index", "bare", "plain", "none"].map((name) => {
    const found = record(name, name === "index" ? "/" : `/${name}`)
    return { ...found, file: at(found.file) }
  })
  const input = (file: string, ...imports: string[]) => [
    at(file),
    { bytes: 0, imports: imports.map((path) => ({ path, kind: "import-statement" as const })) },
  ]
  const metafile = {
    inputs: Object.fromEntries([
      input("app/pages/index.ts", at("app/components/copy.ts"), at("app/components/toggle.ts")),
      input("app/pages/bare.ts", at("app/components/copy.ts")),
      input("app/pages/plain.ts"),
      input("app/pages/none.ts"),
      input("app/components/copy.ts", script("copy")),
      input("app/components/toggle.ts"),
      input("app/layouts/default.ts", at("app/components/theme.ts"), script("toggle")),
      input("app/layouts/plain.ts"),
      input("app/components/theme.ts", script("theme")),
    ]),
    outputs: {},
  } as unknown as Bun.BuildMetafile
  const hamur = {
    options: { rootDir: root },
    routes,
    layouts: [
      { name: "default", file: at("app/layouts/default.ts") },
      { name: "plain", file: at("app/layouts/plain.ts") },
    ],
  } as unknown as HamurContext
  const sources = new Map(
    ["copy", "toggle", "theme"].map((name) => [at(`app/components/${name}.ts`), `/_hamur/${name}-1.js`]),
  )
  expect(await routePageScripts(hamur, metafile, sources)).toEqual({
    index: [
      { source: "app/components/copy.ts", url: "/_hamur/copy-1.js" },
      { source: "app/components/toggle.ts", url: "/_hamur/toggle-1.js" },
      { source: "app/components/theme.ts", url: "/_hamur/theme-1.js" },
    ],
    bare: [{ source: "app/components/copy.ts", url: "/_hamur/copy-1.js" }],
    none: [
      { source: "app/components/toggle.ts", url: "/_hamur/toggle-1.js" },
      { source: "app/components/theme.ts", url: "/_hamur/theme-1.js" },
    ],
  })
})
