import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

const PAGE = (meta: string) => `import type { PageMeta } from "hamur/app"

export const meta = { ${meta} } satisfies PageMeta

export default function Page(): string {
  return "<h1>ALONE_FULL</h1>"
}
`

interface Built {
  app: Fixture
  metafile: Bun.BuildMetafile
  scripts: Map<string, string>
  entry: string
}

async function built(files: Record<string, string> = {}): Promise<Built> {
  let metafile: Bun.BuildMetafile | undefined
  let entry: string | undefined
  const app = await buildFixture("islands-alone-html", {
    prepare: async (root) => {
      for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
    },
    config: {
      hooks: {
        "build:manifest": (manifest) => void (entry = manifest.entry),
        "build:done": ({ client }) => void (metafile = client.metafile!),
      },
    },
  })
  const dir = join(app.root, ".output/public/_hamur")
  const scripts = new Map<string, string>()
  for (const file of await readdir(dir))
    if (file.endsWith(".js")) scripts.set(file, await readFile(join(dir, file), "utf8"))
  return { app, metafile: metafile!, scripts, entry: entry! }
}

const inputsOf = ({ metafile, scripts }: Built): string[] => {
  const outputs = new Map(Object.entries(metafile.outputs).map(([path, output]) => [basename(path), output]))
  return [...scripts.keys()].flatMap((file) =>
    Object.keys(outputs.get(file)?.inputs ?? {}).map((input) => input.replaceAll("\\", "/")),
  )
}

const page = (root: string, path: string) => {
  const file = join(root, ".output/public", path)
  return readFile(file, "utf8").catch(() => readFile(file.replace(/\/index\.html$/, ".html"), "utf8"))
}

describe("an app whose every document is an island page", () => {
  let app: Built

  beforeAll(async () => void (app = await built()), 120_000)
  afterAll(() => app?.app.close())

  test("the client build writes no app entry, no layout, no app root, no not-found component and no error page", () => {
    expect(app.entry).toBe("")
    const inputs = inputsOf(app)
    expect(inputs.some((input) => input.endsWith("hamur/src/runtime/islands.ts"))).toBe(true)
    expect(inputs.some((input) => input.endsWith("app/islands/Counter.ts"))).toBe(true)
    for (const left of ["hamur/src/runtime/client.ts", "hamur/src/app/navigator.ts", "app/app.ts", "/_not-found.ts"])
      expect(inputs.filter((input) => input.endsWith(left) && !input.endsWith("hamur/src/app/app.ts"))).toEqual([])
    expect(inputs.filter((input) => /app\/(?:layouts|middleware|pages)\//.test(input))).toEqual([])
    const code = [...app.scripts.values()].join("\n")
    expect([...new Set(code.match(/ALONE_[A-Z_]+/g))]).toEqual(["ALONE_PLUGIN"])
  })

  test("every script of the output is one the client metafile lists", () => {
    const listed = new Set(Object.keys(app.metafile.outputs).map((path) => basename(path)))
    expect([...app.scripts.keys()].filter((file) => !listed.has(file))).toEqual([])
  })

  test("every document keeps its stylesheets, a plugin's before the app root's, the layout's and the page's", async () => {
    const sheets = async (path: string) => {
      const html = await page(app.app.root, path)
      const urls = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)
      const texts = await Promise.all(urls.map((url) => readFile(join(app.app.root, ".output/public", url), "utf8")))
      return [...texts.join("\n").matchAll(/\.alone-([a-z]+)/g)].map((match) => match[1])
    }
    expect(await sheets("index.html")).toEqual(["plugin", "root", "layout", "page"])
    expect(await sheets("text/index.html")).toEqual(["plugin", "root", "wide"])
    expect((await sheets("404.html")).slice(0, 2)).toEqual(["plugin", "root"])
    expect(await sheets("500.html")).toEqual(["plugin"])
  })

  test("a document names only files that exist, and its scripts are the islands runtime's and the registration's", async () => {
    for (const path of ["index.html", "text/index.html", "404.html", "500.html"]) {
      const html = await page(app.app.root, path)
      const urls = [...html.matchAll(/(?:src|href)="(\/_hamur\/[^"]+)"/g)].map((match) => match[1]!)
      for (const url of urls)
        expect([url, await Bun.file(join(app.app.root, ".output/public", url)).exists()]).toEqual([url, true])
    }
    const text = await page(app.app.root, "text/index.html")
    expect(text.match(/<script type="module"/g)?.length).toBe(1)
    expect(await page(app.app.root, "index.html")).toContain("<hamur-island")
  })

  test("the service worker's list holds the files that are left", async () => {
    const worker = await page(app.app.root, "sw.js")
    for (const file of app.scripts.keys()) expect(worker).toContain(file)
    const named = [...worker.matchAll(/_hamur\/([0-9a-f]{16}\.js)/g)].map((match) => match[1]!)
    expect(named.filter((file) => !app.scripts.has(file))).toEqual([])
  })
})

for (const [name, files] of [
  ['a page with meta.hydrate "full"', { "app/pages/editor.ts": PAGE('hydrate: "full"') }],
  ['an error page with meta.hydrate "full"', { "app/error.ts": PAGE('hydrate: "full"') }],
] as const)
  describe(`the same app with ${name}`, () => {
    let app: Built

    beforeAll(async () => void (app = await built(files)), 120_000)
    afterAll(() => app?.app.close())

    test("the client build writes the app entry, and that document loads it", async () => {
      expect(app.entry).toMatch(/^\/_hamur\/[0-9a-f]{16}\.js$/)
      expect(inputsOf(app).some((input) => input.endsWith("hamur/src/runtime/client.ts"))).toBe(true)
      const html = await page(app.app.root, "app/error.ts" in files ? "500.html" : "editor/index.html")
      expect(html).toContain("ALONE_FULL")
      expect(html).toContain(`src="${app.entry}"`)
      expect(await page(app.app.root, "index.html")).not.toContain(`src="${app.entry}"`)
    })
  })
