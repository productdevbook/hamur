import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = "client-bundle-html"

test('build.clientBundle "single" writes one client JS file and one CSS file holding every route, and no import map', async () => {
  const app = await buildFixture(FIXTURE, {
    preset: "static",
    config: { build: { clientBundle: "single" }, app: { history: "hash" } },
  })
  try {
    const dir = join(app.root, ".output/public/_hamur")
    const files = await readdir(dir)
    const js = files.filter((file) => file.endsWith(".js"))
    const css = files.filter((file) => file.endsWith(".css"))
    expect(js).toHaveLength(1)
    expect(css).toHaveLength(1)
    expect(js[0]).toMatch(/^[0-9a-f]{16}\.js$/)
    expect(css[0]).toMatch(/^[0-9a-f]{16}\.css$/)
    const code = await Bun.file(join(dir, js[0]!)).text()
    expect(code).toContain("<h1>Home</h1>")
    expect(code).toContain("<h1>About</h1>")
    const sheet = await Bun.file(join(dir, css[0]!)).text()
    expect(sheet).toContain("h1{color:#639}")
    expect(sheet).toContain(".pattern")
    const html = await Bun.file(join(app.root, ".output/public/index.html")).text()
    expect(html).not.toContain('<script type="importmap"')
    expect(html).toContain(`<script type="module" src="/_hamur/${js[0]}"></script>`)
    expect(html).toContain(`href="/_hamur/${css[0]}"`)
    expect(html).not.toContain("data-hamur-css")
  } finally {
    await app.close()
  }
}, 120_000)

test('build.clientBundle "inline" writes index.html with the JS and CSS inline, data: URIs for every asset, and nothing under _hamur/', async () => {
  const app = await buildFixture(FIXTURE, { preset: "static" })
  try {
    const publicDir = join(app.root, ".output/public")
    expect(existsSync(join(publicDir, "_hamur"))).toBe(false)
    const html = await Bun.file(join(publicDir, "index.html")).text()
    expect(html).not.toMatch(/\s(?:src|href)="[^"]*\/_hamur\//)
    expect(html).not.toContain('<script type="importmap"')
    expect(html).not.toContain('rel="modulepreload"')
    expect(html).not.toMatch(/<script[^>]* src=/)
    expect(html).toMatch(/<script type="module">[\s\S]*<h1>About<\/h1>[\s\S]*<\/script>/)
    expect(html).toMatch(/<style data-hamur-href="[^"]*">[^<]*h1\{color:#639\}/)
    expect(html).toMatch(/\.pattern\s*\{[^}]*url\("?data:image\/svg\+xml[^)]*;base64,/)
    for (const asset of ["logo.svg", "pattern.svg"]) {
      const base64 = Buffer.from(await Bun.file(join(app.root, "app/assets", asset)).bytes()).toString("base64")
      expect(html).toContain(`;base64,${base64}`)
    }
  } finally {
    await app.close()
  }
}, 120_000)

test('build.clientBundle "single" fails on an app with islands, which each load a chunk of their own', async () => {
  await expect(
    buildFixture("islands-html", {
      preset: "static",
      config: { build: { clientBundle: "single" }, app: { history: "hash" } },
    }),
  ).rejects.toThrow('HAMUR_E1439 build.clientBundle "single" cannot build islands')
}, 120_000)

test('build.clientBundle "single" fails on a worker imported by URL, which needs a script file of its own', async () => {
  const prepare = async (root: string) => {
    await writeFile(join(root, "app/worker.ts"), "postMessage(1);\n")
    await writeFile(
      join(root, "app/pages/work.ts"),
      'export default function Work(): string {\n  new Worker(new URL("../worker.ts", import.meta.url));\n  return "<h1>Work</h1>";\n}\n',
    )
  }
  await expect(
    buildFixture(FIXTURE, {
      preset: "static",
      config: { build: { clientBundle: "single" }, app: { history: "hash" } },
      prepare,
    }),
  ).rejects.toThrow(
    'HAMUR_E1438 build.clientBundle "single" cannot bundle the worker app/worker.ts: a worker URL loads a script file of its own; import it with ?worker&inline',
  )
}, 120_000)
