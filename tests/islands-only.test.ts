import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, setBuildLogLevel } from "../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { track } from "./utils/processes.ts"
import { checkCeiling, hamurInputs, staticGraph } from "./utils/static-graph.ts"

const FIXTURE = "islands-only"
const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const LIBRARIES = ["vue", "svelte", "solid", "html"] as const
const PAGES = ["/only", "/visible", "/own", "/debug"]

/** Every file of `.output/server`, as text, by its path. */
async function serverOutput(root: string): Promise<Map<string, string>> {
  const dir = join(root, ".output/server")
  const files = new Map<string, string>()
  for (const name of await readdir(dir, { recursive: true }))
    files.set(name, await readFile(join(dir, name), "utf8").catch(() => ""))
  return files
}

const holds = (files: Map<string, string>, text: string) => [...files.values()].some((body) => body.includes(text))

/** The modules the server's source maps were made from. */
const sources = (files: Map<string, string>) =>
  [...files]
    .filter(([name]) => name.endsWith(".map"))
    .flatMap(([, body]) => (JSON.parse(body) as { sources: string[] }).sources)

const REACT = /react\.transitional\.element/

/** JS gzipped file by file, the document's static graph: a page whose islands all wait for a directive loads the runtime and the directive chunk. */
const RUNTIME_BUDGET = 10_000
/** The same for a page whose only island is one html island that starts at load: the runtime, the html island entry and the island. */
const HTML_ISLAND_BUDGET = 10_000

/** The modules of Hamur an island page whose islands read no app never loads. */
const APP_MODULES = ["app/app.ts", "app/head.ts", "app/fetch.ts", "runtime/preload.ts", "adapter/index.ts"]

const VUE_SERVER = /@vue\/server-renderer\//
const SVELTE_SERVER = /svelte\/src\/(?:internal\/)?server\//

/** Each island element of a document, without what a library or `hamur dev` adds for its own tooling. */
const islandsOf = (html: string) =>
  [...html.matchAll(/<hamur-island\b[\s\S]*?<\/hamur-island>/g)].map(([element]) =>
    element
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/ _hk=[^\s>]+/g, "")
      .replace(/ data-hamur-src="[^"]*"/g, ""),
  )

async function startDev(root: string): Promise<{ origin: string; output(): string; stop(): Promise<void> }> {
  const child = track(
    Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
      env: cliEnv(),
      cwd: root,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let log = ""
  for (const stream of [child.stdout, child.stderr])
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  const stop = async () => {
    child.kill()
    await child.exited
  }
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    const origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
    if (origin) return { origin, output: () => log, stop }
    await Bun.sleep(50)
  }
  await stop()
  throw new Error(`hamur dev did not start:\n${log}`)
}

describe("islands that render only in the browser · a React app with four island libraries", () => {
  let app: Fixture
  let files: Map<string, string>
  let metafile: Bun.BuildMetafile
  const logs: Array<{ level: string; msg: string }> = []

  beforeAll(async () => {
    const remove = addBuildLogSink({ write: (record) => void logs.push({ level: record.level, msg: record.msg }) })
    const level = setBuildLogLevel("debug")
    try {
      app = await buildFixture(FIXTURE, {
        config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
      })
    } finally {
      setBuildLogLevel(level)
      remove()
    }
    files = await serverOutput(app.root)
  }, 240_000)
  afterAll(() => app?.close())

  test("the server output holds no code of an island that is only everywhere, and holds the code of the others", () => {
    for (const library of LIBRARIES) {
      expect(holds(files, `marker-only-${library}`)).toBe(false)
      expect(holds(files, `marker-shown-${library}`)).toBe(true)
    }
    expect(holds(files, "marker-own-react")).toBe(false)
  })

  test("a library's server renderer is in the output while an island of it renders", () => {
    expect(sources(files).some((source) => VUE_SERVER.test(source))).toBe(true)
    expect(sources(files).some((source) => SVELTE_SERVER.test(source))).toBe(true)
  })

  test("the build says how many islands the server bundle holds as keys only", () => {
    const line = logs.find(({ msg }) => msg.includes("render only in the browser"))
    expect(line?.level).toBe("info")
    expect(line?.msg).toMatch(
      /^5 of 12 islands render only in the browser: the server bundle holds their keys, not their code \([\d.]+ (?:B|kB) of source\)$/,
    )
  })

  test("--debug names each island that keeps its code for a use the build cannot read", () => {
    const lines = logs.filter(({ msg }) => msg.startsWith("island ")).map(({ msg }) => msg)
    expect(lines.toSorted()).toEqual([
      "island html/Clock keeps its server code: app/pages/debug.tsx uses it with on={mode} at app/pages/debug.tsx:19",
      "island solid/Ticker keeps its server code: app/pages/debug.tsx reaches it through import.meta.glob",
    ])
  })

  test("an island page whose islands are all of other libraries loads no React, and the page with a React island preloads its entry", async () => {
    const visible = await app.html("/visible")
    expect((await staticGraph(app.root, visible)).some(({ code }) => REACT.test(code))).toBe(false)
    const own = await app.html("/own")
    const table = JSON.parse(
      /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(own)![1]!,
    ) as { chunks: Record<string, string> }
    expect(own).toContain(`<link rel="modulepreload" href="${table.chunks["#hamur-chunk/island-libraries/react"]}"`)
    expect((await staticGraph(app.root, own)).some(({ code }) => REACT.test(code))).toBe(true)
  })

  test("an island page whose islands all wait for a directive, and one whose html island starts at load, each load under 10 KB of JS gzipped", async () => {
    checkCeiling("/visible", await staticGraph(app.root, await app.html("/visible")), RUNTIME_BUDGET)
    const html = await app.html("/html")
    expect(html).toContain('component="#hamur-chunk/islands/html/Shown"')
    checkCeiling("/html", await staticGraph(app.root, html), HTML_ISLAND_BUDGET)
  })

  test("the page of an html island loads neither the islands' app nor the app's modules, and a page with a React island beside it loads the app", async () => {
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
      islands: { chunks: Record<string, { js: string[] }> }
    }
    const islandApp = manifest.islands.chunks["island-app"]!.js[0]!
    const html = await staticGraph(app.root, await app.html("/html"))
    expect(html.map(({ url }) => url)).not.toContain(islandApp)
    expect(hamurInputs(metafile, html, APP_MODULES)).toEqual([])
    const mixed = await staticGraph(app.root, await app.html("/mixed"))
    expect(mixed.map(({ url }) => url)).toContain(islandApp)
  })

  test("an only island's element is the fallback and the attributes the module would give", async () => {
    const html = await app.html("/only")
    expect(html).toMatch(
      /<hamur-island uid="i0" component="#hamur-chunk\/islands\/vue\/Only" library="vue" on="only" props="[^"]*"><p id="only-vue-fallback">Loading vue<\/p><\/hamur-island>/,
    )
    expect(await app.html("/own")).toContain('<p id="own-fallback">Loading own</p>')
  })

  test("each page's islands are the ones hamur dev renders, where the module holds the island's code", async () => {
    const built = new Map<string, string[]>()
    for (const path of PAGES) built.set(path, islandsOf(await app.html(path)))
    expect(built.get("/visible")!.join("")).toContain("marker-shown-vue")
    const dev = await startDev(app.root)
    try {
      for (const path of PAGES) {
        const html = await (await fetch(new URL(path, dev.origin), { headers: { accept: "text/html" } })).text()
        if (!islandsOf(html).length)
          console.log(`[windows-dev] islands ${path}: ${html.slice(0, 1500)}\n${dev.output().slice(-4000)}`)
        expect({ path, islands: islandsOf(html) }).toEqual({ path, islands: built.get(path)! })
      }
    } finally {
      await dev.stop()
    }
  }, 120_000)
})

describe("islands that render only in the browser · no island of a library renders", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture(FIXTURE, { prepare: (root) => rm(join(root, "app/pages/visible.tsx")) })
  }, 240_000)
  afterAll(() => app?.close())

  test("the server output holds neither vue's nor svelte's server renderer, nor any of their islands", async () => {
    const files = await serverOutput(app.root)
    expect(sources(files).some((source) => VUE_SERVER.test(source))).toBe(false)
    expect(sources(files).some((source) => SVELTE_SERVER.test(source))).toBe(false)
    for (const library of ["vue", "svelte"]) {
      expect(holds(files, `marker-only-${library}`)).toBe(false)
      expect(holds(files, `marker-shown-${library}`)).toBe(false)
    }
    expect(await app.html("/only")).toContain('<p id="only-svelte-fallback">Loading svelte</p>')
  })
})

for (const [framework, library] of [
  ["vue", "svelte"],
  ["svelte", "vue"],
  ["angular", "vue"],
] as const)
  describe(`islands that render only in the browser · a ${framework} app with ${library} islands`, () => {
    let app: Fixture
    let files: Map<string, string>
    const logs: string[] = []

    beforeAll(async () => {
      const remove = addBuildLogSink({ write: (record) => void logs.push(record.msg) })
      const level = setBuildLogLevel("debug")
      try {
        app = await buildFixture(`islands-only-${framework}`)
      } finally {
        setBuildLogLevel(level)
        remove()
      }
      files = await serverOutput(app.root)
    }, 240_000)
    afterAll(() => app?.close())

    test("the server output holds no code of an island whose every use in the template is on=only", () => {
      expect(holds(files, `marker-only-${library}`)).toBe(false)
      expect(holds(files, `marker-own-${framework}`)).toBe(false)
      expect(holds(files, `marker-shown-${library}`)).toBe(true)
      if (framework === "angular") expect(holds(files, "marker-url-vue")).toBe(false)
    })

    test("a name used elsewhere, a spread, children and an on that is not a literal keep the island's code", () => {
      for (const kept of framework === "angular"
        ? ["elsewhere", "children", "dynamic"]
        : ["elsewhere", "spread", "children", "dynamic"])
        expect({ kept, held: holds(files, `marker-${kept}-${library}`) }).toEqual({ kept, held: true })
    })

    test("--debug names the islands kept for a use the build cannot read, and none that the server renders", () => {
      const page = `app/pages/kept.${framework === "angular" ? "ts" : framework}`
      const line = framework === "vue" ? 19 : 18
      const on = framework === "vue" ? ':on="mode"' : framework === "svelte" ? "on={mode}" : '[on]="mode"'
      expect(logs.filter((msg) => msg.startsWith("island ")).toSorted()).toEqual(
        framework === "angular"
          ? [
              `island ${library}/Dynamic keeps its server code: ${page} uses it with ${on} at ${page}:14`,
              `island ${library}/Elsewhere keeps its server code: ${page} uses it also as a value at ${page}:21`,
            ]
          : [
              `island ${library}/Dynamic keeps its server code: ${page} uses it with ${on} at ${page}:${line + 2}`,
              `island ${library}/Elsewhere keeps its server code: ${page} uses it also as a value at ${page}:13`,
              `island ${library}/Spread keeps its server code: ${page} uses it in an Island with a spread at ${page}:${line + 1}`,
            ],
      )
    })

    test("an only island's element holds the page's fallback", async () => {
      expect(await app.html("/only")).toContain(`<p id="only-${library}-fallback">Loading ${library}</p>`)
      expect(await app.html("/own")).toContain('<p id="own-fallback">Loading own</p>')
    })

    test("each page's islands are the ones hamur dev renders, where the module holds the island's code", async () => {
      const pages = ["/only", "/own", "/visible", "/kept", ...(framework === "angular" ? ["/url"] : [])]
      const built = new Map<string, string[]>()
      for (const path of pages) built.set(path, islandsOf(await app.html(path)))
      expect(built.get("/visible")!.join("")).toContain(`marker-shown-${library}`)
      const dev = await startDev(app.root)
      try {
        for (const path of pages) {
          const html = await (await fetch(new URL(path, dev.origin), { headers: { accept: "text/html" } })).text()
          expect({ path, islands: islandsOf(html) }).toEqual({ path, islands: built.get(path)! })
        }
      } finally {
        await dev.stop()
      }
    }, 120_000)
  })
