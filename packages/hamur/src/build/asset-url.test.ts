import { afterEach, beforeAll, afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { assetUrlStep, rewriteAssetUrls } from "./asset-url.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import type { HamurContext } from "./context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { importPath } from "./paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const RUNTIME = join(import.meta.dir, "../runtime/asset-base.ts")
const runtimeFrom = (file: string) => JSON.stringify(importPath(join(root, file), RUNTIME))
let root = ""
const messages: string[] = []
const url = async (file: string) => `/_hamur/${file.slice(root.length + 1).replace(/[\\/.]/g, "-")}`
const hamur = () => ({ options: { rootDir: root } }) as unknown as HamurContext
const rewrite = (code: string, file = "app/pages/x.ts") =>
  rewriteAssetUrls(code, join(root, file), false, {
    hamur: hamur(),
    url,
    warn: (message) => void messages.push(message),
  })

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-asset-url-"))
  await writeFile(join(root, "package.json"), JSON.stringify({ imports: { "#img/*": "./app/img/*" } }))
  for (const file of [
    "app/pages/a.svg",
    "app/img/a.png",
    "app/img/b.png",
    "app/img/c.ts",
    "app/pages/w.ts",
    "node_modules/pkg/index.js",
  ]) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), "x")
  }
})
afterAll(() => rm(root, { recursive: true, force: true }))
afterEach(() => void (messages.length = 0))

test("a relative literal becomes the asset URL over __hamurAssetBase(), with the import on the first line", async () => {
  const out = await rewrite(`export const a = 1;\nexport const u = new URL('./a.svg', import.meta.url);\n`)
  expect(out).toBe(
    `import { __hamurAssetBase } from ${runtimeFrom("app/pages/x.ts")}; export const a = 1;\nexport const u = new URL("/_hamur/app-pages-a-svg", __hamurAssetBase());\n`,
  )
  expect(messages).toEqual([])
})

test("a #img/ literal resolves through package.json imports", async () => {
  expect(await rewrite(`new URL("#img/a.png", import.meta.url)`)).toContain(
    `new URL("/_hamur/app-img-a-png", __hamurAssetBase())`,
  )
})

test("a template literal with a variable part emits every matching file and becomes a lookup", async () => {
  const out = await rewrite("const n = 'a';\nexport const u = new URL(`../img/${n}.png`, import.meta.url);\n")
  expect(out).toContain(
    `new URL(__hamurAssetPick({ "../img/a.png": "/_hamur/app-img-a-png", "../img/b.png": "/_hamur/app-img-b-png" }, \`../img/\${n}.png\`), __hamurAssetBase())`,
  )
  expect(out).toContain(`import { __hamurAssetBase, __hamurAssetPick } from `)
  expect(out).not.toContain("app-img-c")
})

test("a missing target is left as written and warns with file:line:column", async () => {
  const code = `export const a = 1;\n\n   const u = new URL("./nope.svg", import.meta.url);\n`
  expect(await rewrite(code)).toBeUndefined()
  expect(messages).toEqual([
    `app/pages/x.ts:3:14: ${diagnostic("HAMUR_W1217", `new URL("./nope.svg", import.meta.url): app/pages/nope.svg does not exist`)}`,
  ])
})

test("a script target, a glob without a file and a non-literal first argument are left as written with a warning", async () => {
  expect(
    await rewrite(
      `new URL("./w.ts", import.meta.url);\nnew URL(\`./none/\${n}.png\`, import.meta.url);\nnew URL(path, import.meta.url);`,
    ),
  ).toBeUndefined()
  expect(messages).toEqual([
    `app/pages/x.ts:1:1: ${diagnostic("HAMUR_W1217", `new URL("./w.ts", import.meta.url): app/pages/w.ts is a script, which has no URL until it is built; import it with ?url for its built file`)}`,
    "app/pages/x.ts:2:1: " +
      diagnostic("HAMUR_W1217", "new URL(`./none/${n}.png`, import.meta.url): app/pages/none/*.png matches no file"),
    "app/pages/x.ts:3:1: " +
      diagnostic(
        "HAMUR_W1217",
        "new URL(path, import.meta.url): the first argument is not a string or template literal, so the call is left as written",
      ),
  ])
})

test("new URL inside new Worker or new SharedWorker, other bases, strings and comments are left alone", async () => {
  const code = [
    `new Worker(new URL("./a.svg", import.meta.url), { type: "module" });`,
    `new SharedWorker(new URL("./a.svg", import.meta.url));`,
    `new URL("./a.svg", location.href);`,
    `new URL("https://example.com/x", import.meta.url);`,
    `new URL("./", import.meta.url);`,
    `const s = 'new URL("./a.svg", import.meta.url)'; // new URL("./a.svg", import.meta.url)`,
  ].join("\n")
  expect(await rewrite(code)).toBeUndefined()
  expect(messages).toEqual([])
})

test("a file under node_modules is rewritten without warnings for what it leaves", async () => {
  const file = "node_modules/pkg/index.js"
  expect(await rewrite(`new URL("./missing.png", import.meta.url);`, file)).toBeUndefined()
  expect(messages).toEqual([])
})

test("the import goes after a hashbang", async () => {
  expect(await rewrite(`#!/usr/bin/env bun\nnew URL("./a.svg", import.meta.url);`)).toStartWith(
    `#!/usr/bin/env bun\nimport { __hamurAssetBase } from `,
  )
})

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const SVG = `<svg xmlns="http://www.w3.org/2000/svg"></svg>`

test("the step skips a server-only file in the server build and sees it in the client build", async () => {
  const app = await createApp({})
  apps.push(app)
  const context = await createContext({ rootDir: app.root })
  const noop = async () => ""
  for (const file of ["server/util.ts", "app/x.server.ts", "app/server/y.ts"]) {
    expect(assetUrlStep(context, "server", noop).sees(join(app.root, file), "file", false)).toBe(false)
    expect(assetUrlStep(context, "client", noop).sees(join(app.root, file), "file", false)).toBe(true)
  }
  expect(assetUrlStep(context, "server", noop).sees(join(app.root, "app/pages/index.ts"), "file", false)).toBe(true)
  expect(assetUrlStep(context, "server", noop).sees(join(app.root, "app/pages/index.ts"), "hamur-query", true)).toBe(
    false,
  )
})

test(".href is the request origin plus one hashed asset, written once, and the client bundle has no file: URL", async () => {
  const app = await createApp(
    { "app/pages/u.ts": `export default () => new URL("../a.svg", import.meta.url).href;`, "app/a.svg": SVG },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { ignore: ["/u"] } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const files = (await readdir(join(app.root, ".output/public/_hamur"))).filter((file) =>
    /^a-[0-9a-f]{8}\.svg$/.test(file),
  )
  expect(files).toHaveLength(1)
  const served = await serveOutput(app.root, "bun")
  servers.push(served)
  const body = await (await fetch(`${served.origin}/u`, { headers: { accept: "text/html" } })).text()
  expect(body).toContain(`${served.origin}/_hamur/${files[0]}`)
  for (const file of await readdir(join(app.root, ".output/public"), { recursive: true })) {
    if (file.endsWith(".js"))
      expect(await Bun.file(join(app.root, ".output/public", file)).text()).not.toContain("file://")
  }
}, 60_000)
