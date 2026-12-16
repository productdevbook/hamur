import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildFixture, createApp, type Fixture } from "./utils/app.ts"
import { posix } from "./utils/paths.ts"

const open: Fixture[] = []
async function fixture(options: Parameters<typeof buildFixture>[1] = {}): Promise<Fixture> {
  const built = await buildFixture("base-html", options)
  open.push(built)
  return built
}
afterAll(() => Promise.all(open.map((entry) => entry.close())))

const SCRIPT_MARKS = [
  '<script type="module"',
  'type="importmap"',
  'rel="modulepreload"',
  "__hamur_payload",
  'property="csp-nonce"',
]

const PAGE_SCRIPT_FILE = /^copy-[0-9a-f]{16}\.js(\.map)?$/

async function files(dir: string): Promise<string[]> {
  return (await readdir(dir, { recursive: true }).catch(() => [] as string[])).map((name) => posix(String(name)))
}

describe("script-free pages", () => {
  test("app.scripts: false writes no script, keeps CSS links and useHead tags, and ships 0 B of JS", async () => {
    const app = await fixture()
    const dir = join(app.root, ".output/public/_hamur")
    expect((await files(dir)).filter((name) => /\.js(\.map)?$/.test(name))).toEqual([])
    expect((await files(dir)).some((name) => name.endsWith(".css"))).toBe(true)
    const html = await app.html("/")
    for (const mark of SCRIPT_MARKS) expect(html, mark).not.toContain(mark)
    expect(html).toMatch(/<link rel="stylesheet" href="\/_hamur\/[^"]+\.css"/)
    expect(html).toMatch(/<meta name="description" content="A page with no script"/)
    expect(html).toContain("window.__fromUseHead = 1")
    expect(html).toContain("<h1>Base</h1>")
    expect(html).toContain('<a href="/other"')
    const other = await app.html("/other")
    expect(other).not.toContain("<script")
    expect(await app.html("/plain")).not.toContain("<script")
  })

  test("the static preset writes no _payload.json for a script-free app", async () => {
    const app = await fixture({ preset: "static" })
    const names = await files(join(app.root, ".output/public"))
    expect(names.filter((name) => name.endsWith("_payload.json"))).toEqual([])
    expect(names).toContain("index.html")
    expect(names).toContain("other/index.html")
    expect(await Bun.file(join(app.root, ".output/public/index.html")).text()).not.toContain('<script type="module"')
  })

  test("meta.scripts = false in a default html build leaves that page bare and the others as they were", async () => {
    const app = await fixture({ config: { app: { scripts: true } } })
    const plain = await app.html("/plain")
    for (const mark of SCRIPT_MARKS) expect(plain, mark).not.toContain(mark)
    expect(plain).toContain("<h1>Plain</h1>")
    expect(plain).toContain('<a href="/"')
    const home = await app.html("/")
    expect(home).toContain('<script type="module"')
    expect(home).toContain("__hamur_payload")
    expect(home).toContain('type="importmap"')
    const dir = join(app.root, ".output/public/_hamur")
    expect((await files(dir)).some((name) => name.endsWith(".js"))).toBe(true)
  })

  test("a _meta.ts under a script-free app builds and the covered page renders without scripts", async () => {
    const app = await fixture({
      prepare: async (root) => {
        await mkdir(join(root, "app/pages/area"), { recursive: true })
        await writeFile(join(root, "app/pages/area/_meta.ts"), `export const meta = { layout: false };\n`)
        await writeFile(join(root, "app/pages/area/inside.ts"), `export default (): string => "<h1>Inside</h1>";\n`)
      },
    })
    const html = await app.html("/area/inside")
    expect(html).toContain("<h1>Inside</h1>")
    expect(html).not.toContain("<script")
  })

  for (const library of ["react", "preact", "vue", "svelte", "solid"]) {
    test(`app.scripts: false in ${library} ships no JavaScript of Hamur's and writes only the page scripts the pages name`, async () => {
      const app = await buildFixture(`conformance-${library}`, { config: { app: { scripts: false } } })
      open.push(app)
      const names = await files(join(app.root, ".output/public/_hamur"))
      const scripts = names.filter((name) => /\.js(\.map)?$/.test(name))
      expect(scripts.filter((name) => !PAGE_SCRIPT_FILE.test(name))).toEqual([])
      expect(scripts.filter((name) => name.endsWith(".js"))).toHaveLength(1)
      for (const path of ["/", "/about", "/static", "/legal"]) {
        const html = await app.html(path)
        for (const mark of SCRIPT_MARKS) expect(html, `${path} ${mark}`).not.toContain(mark)
        expect(html, path).not.toContain("<script")
      }
      for (const path of ["/page-script", "/page-script-static"]) {
        const html = await app.html(path)
        for (const mark of SCRIPT_MARKS.slice(1)) expect(html, `${path} ${mark}`).not.toContain(mark)
        const tags = html.match(/<script\b[^>]*>/g) ?? []
        expect(tags, path).toHaveLength(1)
        expect(tags[0], path).toContain('type="module"')
        expect(tags[0], path).toContain("data-hamur-script")
        expect(scripts, path).toContain(tags[0]!.match(/src="\/_hamur\/(copy-[0-9a-f]{16}\.js)"/)?.[1])
      }
      const lost = await app.fetch("/unknown")
      expect(lost.status).toBe(404)
      expect(await lost.text()).not.toContain("<script")
    }, 120_000)
  }

  test("a page that sets meta.scripts and meta.rules.scripts fails the build", async () => {
    const app = await createApp({
      "app/pages/index.ts": `export default () => "<h1>x</h1>"; export const meta = { scripts: false, rules: { scripts: false } };`,
    })
    try {
      await expect((async () => build(await createContext({ rootDir: app.root })))()).rejects.toThrow(
        "sets meta.scripts and meta.rules.scripts; set one of them",
      )
    } finally {
      await app.cleanup()
    }
  })
})
