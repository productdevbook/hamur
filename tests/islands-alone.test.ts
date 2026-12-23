import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import type { HamurConfig } from "../packages/hamur/src/config/types.ts"
import { addBuildLogSink, setBuildLogLevel } from "../packages/hamur/src/log/index.ts"
import { buildFixture, copyFixture, type Fixture } from "./utils/app.ts"
import { removeDirectory } from "./utils/remove.ts"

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

async function built(files: Record<string, string> = {}, config: HamurConfig = {}): Promise<Built> {
  let metafile: Bun.BuildMetafile | undefined
  let entry: string | undefined
  const app = await buildFixture("islands-alone-html", {
    prepare: async (root) => {
      for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
    },
    config: {
      ...config,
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
    const named = [...worker.matchAll(/_hamur\/([0-9a-f]{16}\.js)\b/g)].map((match) => match[1]!)
    expect(named.filter((file) => !app.scripts.has(file))).toEqual([])
  })
})

test("serviceWorker.exclude leaves out the stylesheet of a layout whose script the build left out, and the precache names no left out script", async () => {
  const { app, scripts } = await built(
    {},
    { serviceWorker: { generate: "precache", exclude: ["app/layouts/wide.ts", "app/assets/wide.css"] } },
  )
  try {
    const worker = await page(app.root, "sw.js")
    const dir = join(app.root, ".output/public/_hamur")
    const listed: Record<string, boolean> = {}
    for (const file of await readdir(dir)) {
      const name = file.endsWith(".css") && /\.alone-([a-z]+)/.exec(await readFile(join(dir, file), "utf8"))?.[1]
      if (name) listed[name] = worker.includes(file)
    }
    expect(listed).toMatchObject({ layout: true, root: true, wide: false })
    const named = [...worker.matchAll(/_hamur\/([0-9a-f]{16}\.js)\b/g)].map((match) => match[1]!)
    expect(named.toSorted()).toEqual([...scripts.keys()].toSorted())
  } finally {
    await app.close()
  }
}, 240_000)

test("a change of a layout alone gives another build id, and the same app in another directory the same one", async () => {
  const idOf = async (files?: Record<string, string>) => {
    const { app } = await built(files)
    const { buildId } = (await Bun.file(join(app.root, ".output/public/_version.json")).json()) as { buildId: string }
    await app.close()
    return buildId
  }
  const layout = await readFile(join(import.meta.dir, "fixtures/islands-alone-html/app/layouts/default.ts"), "utf8")
  const first = await idOf()
  expect(await idOf()).toBe(first)
  expect(await idOf({ "app/layouts/default.ts": layout.replace("ALONE_LAYOUT", "ALONE_CHANGED") })).not.toBe(first)
}, 240_000)

test("a form of a layout, the app root, the not-found or the error component keeps its handler, also from the build cache", async () => {
  const names = ["byLayout", "byRoot", "byNotFound", "byError", "byNone"]
  const id = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
  const form = (name: string, children: string) => `import { Form${children && ", Outlet"} } from "@hamur/adapter-html"
import { ${name} } from "#server"

export default (${name === "byLayout" ? "{ children }: { children?: string }" : ""}) =>
  \`\${Form({ action: ${name} }, "<button>Send</button>")}${name === "byLayout" ? "${children}" : children}\`
`
  const root = await copyFixture("islands-alone-html")
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  const level = setBuildLogLevel("info")
  try {
    for (const [path, text] of Object.entries({
      "server/index.ts": `export { ${names.join(", ")} } from "./forms.ts"\n`,
      "server/forms.ts": `import { defineHandler } from "hamur/server"
${names.map((name) => `export const ${name} = defineHandler({ handler: () => new Response("${name} ran") })`).join("\n")}
`,
      "app/layouts/default.ts": form("byLayout", ""),
      "app/app.ts": form("byRoot", "${Outlet()}"),
      "app/pages/_not-found.ts": form("byNotFound", ""),
      "app/error.ts": form("byError", ""),
    }))
      await Bun.write(join(root, path), text)
    const run = async () => {
      const hamur = await createContext({ rootDir: root, overrides: { preset: "bun", build: { cache: true } } })
      await build(hamur)
      return { closed: [...hamur.closedHandlers!], buildId: hamur.buildId }
    }
    const cold = await run()
    expect(cold.closed).toEqual([id("byNone")])
    const server = (await import(join(root, ".output/server/index.mjs"))) as {
      default: { fetch(request: Request): Promise<Response> }
    }
    const post = async (name: string) => {
      const response = await server.default.fetch(
        new Request(`http://localhost/?_fn=${id(name)}`, {
          method: "POST",
          body: "",
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/html" },
        }),
      )
      return response.status === 200 ? await response.text() : response.status
    }
    for (const name of names.slice(0, -1)) expect(await post(name)).toBe(`${name} ran`)
    expect(await post("byNone")).toBe(404)
    expect(lines.some((line) => line.startsWith("Build cache: restored"))).toBe(false)
    expect(await run()).toEqual(cold)
    expect(lines.some((line) => line.startsWith("Build cache: restored"))).toBe(true)
  } finally {
    setBuildLogLevel(level)
    remove()
    await removeDirectory(root)
  }
}, 240_000)

for (const [name, more] of [
  ["alone", {}],
  ['beside a page with meta.hydrate "full"', { "app/pages/editor.ts": PAGE('hydrate: "full"') }],
] as const)
  test(`a handler that only a form of an island page names has its endpoint, one the page only calls has none, ${name}`, async () => {
    const id = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
    const names = ["posted", "wrapped", "called", "handed", "unused"]
    const root = await copyFixture("islands-alone-html")
    try {
      for (const [path, text] of Object.entries({
        "server/index.ts": `export { ${names.join(", ")} } from "./forms.ts"\n`,
        "server/forms.ts": `import { defineHandler } from "hamur/server"
import { handed as other } from "#server"
${names.map((name) => `export const ${name} = defineHandler({ handler: () => new Response(${name === "called" ? '"called " + other.label' : `"${name} ran"`}) })`).join("\n")}
`,
        "app/components/Send.ts": `import { Form } from "@hamur/adapter-html"
import { wrapped } from "#server"

export const send = () => Form({ action: wrapped }, "<button>Send</button>")
`,
        "app/pages/contact.ts": `import type { PageMeta } from "hamur/app"
import { Form } from "@hamur/adapter-html"
import { called, posted } from "#server"
import { send } from "../components/Send.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export const later = () => called()

export default (): string => \`\${Form({ action: posted }, "<button>Send</button>")}\${send()}<i>\${later.length}</i>\`
`,
        ...more,
      }))
        await Bun.write(join(root, path), text)
      const hamur = await createContext({ rootDir: root, overrides: { preset: "bun" } })
      await build(hamur)
      expect([...hamur.closedHandlers!].toSorted()).toEqual(["called", "handed", "unused"].map(id).toSorted())
      const { default: server } = (await import(join(root, ".output/server/index.mjs"))) as {
        default: { fetch(request: Request): Promise<Response> }
      }
      const post = async (path: string, type: string) => {
        const answer = await server.fetch(
          new Request(`http://localhost${path}`, {
            method: "POST",
            headers: { "content-type": type, accept: "text/html" },
          }),
        )
        return answer.status === 200 ? answer.text() : answer.status
      }
      const answers = async (name: string) => [
        await post(`/contact?_fn=${id(name)}`, "application/x-www-form-urlencoded"),
        await post(`/_hamur/fn/${id(name)}`, "application/json"),
      ]
      for (const name of ["posted", "wrapped"]) expect(await answers(name)).toEqual([`${name} ran`, `${name} ran`])
      for (const name of ["called", "unused"]) expect(await answers(name)).toEqual([404, 404])
    } finally {
      await removeDirectory(root)
    }
  }, 240_000)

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
