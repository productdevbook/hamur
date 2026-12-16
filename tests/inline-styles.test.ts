import { afterAll, expect, test } from "bun:test"
import { readdir, rm } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const rules = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `.${prefix}${i}{padding:${i}px ${i + 1}px}`).join("\n")
const SMALL = rules("small", 45)
const LARGE = rules("large", 450)

const config = (preset: string, extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: { inlineStyles: 4096 }, ${extra} }));`

async function built(preset: string, extra?: string): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.css": SMALL,
      "app/pages/index.ts": `import "./index.css";\nexport default () => "home";\n`,
      "app/pages/big.css": LARGE,
      "app/pages/big.ts": `import "./big.css";\nexport default () => "big";\n`,
    },
    config(preset, extra),
  )
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

const manifestOf = async (app: FakeApp) =>
  JSON.parse(await Bun.file(join(app.root, ".output/server/manifest.json")).text()) as {
    routes: Record<string, { css: string[] }>
    inline: Record<string, string>
  }

test("build.inlineStyles 4096: a 1 KiB route stylesheet is a <style>, a 10 KiB one stays a link, and early hints list only the linked one", async () => {
  const app = await built("bun", "server: { earlyHints: true },")
  const manifest = await manifestOf(app)
  const [small] = manifest.routes.index!.css
  const [large] = manifest.routes.big!.css
  expect(Object.keys(manifest.inline)).toEqual([small!])
  expect(manifest.inline[small!]).toContain(".small0{")
  expect(manifest.inline[small!]).not.toEndWith("\n")

  const served: ServedOutput = await serveOutput(app.root, "bun")
  cleanups.push(served.stop)
  const home = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
  const html = await home.text()
  expect(html).toContain(`<style data-hamur-href="${small}" data-hamur-css>${manifest.inline[small!]}</style>`)
  expect(html).not.toContain(`<link rel="stylesheet" href="${small}"`)
  expect(home.headers.get("link") ?? "").not.toContain(small!)

  const big = await fetch(`${served.origin}/big`, { headers: { accept: "text/html" } })
  const bigHtml = await big.text()
  expect(bigHtml).toContain(`<link rel="stylesheet" href="${large}" data-hamur-css>`)
  expect(bigHtml).not.toContain("<style data-hamur-href")
  expect(big.headers.get("link")).toContain(`<${large}>; rel=preload; as=style`)
}, 120_000)

test("the CSS text comes from the manifest in the server bundle: the document has it with the client files gone", async () => {
  const app = await built("bun")
  const manifest = await manifestOf(app)
  const [small] = manifest.routes.index!.css
  for (const file of await readdir(join(app.root, ".output/public"), { recursive: true }))
    if (file.endsWith(".css")) await rm(join(app.root, ".output/public", file))
  const served = await serveOutput(app.root, "bun")
  cleanups.push(served.stop)
  expect(await (await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })).text()).toContain(
    `<style data-hamur-href="${small}" data-hamur-css>.small0{`,
  )
}, 120_000)

test("nonce: the inline style carries the request's nonce under server.csp mode nonce", async () => {
  const app = await built("bun", `server: { csp: { mode: "nonce" } },`)
  const manifest = await manifestOf(app)
  const [small] = manifest.routes.index!.css
  const served = await serveOutput(app.root, "bun")
  cleanups.push(served.stop)
  const response = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
  const nonce = response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]!
  expect(await response.text()).toContain(`<style data-hamur-href="${small}" data-hamur-css nonce="${nonce}">`)
}, 120_000)

test("static preset: the prerendered page has the inline style and no link for it", async () => {
  const app = await built("static", `routeRules: { "/": { prerender: true } },`)
  const publicDir = join(app.root, ".output/public")
  const html = await Bun.file(join(publicDir, "index.html")).text()
  expect(html).toMatch(/<style data-hamur-href="[^"]+" data-hamur-css>\.small0\{/)
  expect(html).not.toMatch(/<link rel="stylesheet"/)
}, 120_000)
