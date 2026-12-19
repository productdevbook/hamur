import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { copyFile, mkdtemp, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { executableName } from "./bun-compile-output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))
const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun-compile" }));`

const FILES = {
  "app/big.png": "p".repeat(6000),
  "app/pages/index.ts": `import png from "../big.png";\nexport default () => "<h1>home</h1><img src=" + png + ">";`,
  "app/pages/items/[id].ts": `export default ({ id }) => "<h1>item " + id + "</h1>";`,
  "app/pages/prehydrate.ts": `export default () => "marked";`,
  "app/pages/about.ts": `export default () => "about";`,
  "public/robots.txt": "User-agent: *\n",
  "public/img/a.txt": "a".repeat(4000),
  "/api/info": `export default () => Response.json({ standalone: Bun.isStandaloneExecutable, port: typeof process.env.PORT })`,
  "POST /api/echo": `export default async ({ request }) => Response.json({ got: await request.json() })`,
  "/api/lazy": `export default async () => new Response((await import("../../app/pages/about.ts")).default())`,
  "/api/generated": `export default () => new Response(String(new Function("a", "b", "return a + b")(1, 2)))`,
  "node_modules/@hamur/adapter-fake/server.js": `import { prehydrate } from "hamur/adapter";
export async function render(ctx) {
  const body = ctx.tree.components.map((c) => c.component({ ...ctx.route.params, ...c.props })).join("");
  if (ctx.route.name !== "prehydrate") return { body };
  const id = prehydrate(ctx.app, (el) => void (document.documentElement.dataset.seen = el.tagName));
  return { body: '<section data-hamur-p="' + id + '">' + body + "</section>" };
}`,
}

const APP = executableName({})
const STARTS = 5

interface Server {
  origin: string
  startMs: number
  rssMb: number | undefined
  output(): string
  stop(): Promise<void>
}

async function residentMb(pid: number): Promise<number | undefined> {
  if (process.platform === "win32") return undefined
  const ps = Bun.spawn(["ps", "-o", "rss=", "-p", String(pid)], { stdout: "pipe", stderr: "ignore" })
  return Number((await new Response(ps.stdout).text()).trim()) / 1024
}

async function start(directory: string): Promise<Server> {
  const port = freePort()
  const origin = `http://127.0.0.1:${port}`
  const started = performance.now()
  const child = track(
    Bun.spawn([join(directory, APP)], {
      cwd: directory,
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let text = ""
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) text += decoder.decode(chunk, { stream: true })
  }
  const ended = Promise.all([read(child.stdout), read(child.stderr)])
  const stop = async () => {
    child.kill()
    await child.exited
  }
  for (;;) {
    const answered = await fetch(origin).then(
      async (response) => {
        await response.arrayBuffer()
        return true
      },
      () => false,
    )
    if (answered) break
    if (child.exitCode !== null || child.signalCode !== null) {
      await ended
      throw new Error(`the executable exited with ${child.exitCode ?? child.signalCode}:\n${text}`)
    }
    if (performance.now() - started > 30_000) {
      await stop()
      throw new Error(`the executable did not answer within 30 s:\n${text}`)
    }
    await Bun.sleep(1)
  }
  const startMs = performance.now() - started
  return { origin, startMs, rssMb: await residentMb(child.pid), output: () => text, stop }
}

interface Answer {
  status: number
  type: string | null
  etag: string | null
  body: string
}

async function answer(server: Server, path: string, init?: RequestInit): Promise<Answer> {
  const response = await fetch(new URL(path, server.origin), init)
  const body = await response.text()
  if (response.status >= 500) throw new Error(`${path} answered ${response.status}: ${body}\n${server.output()}`)
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    etag: response.headers.get("etag"),
    body,
  }
}

const median = (values: number[]): number => values.toSorted((a, b) => a - b)[values.length >> 1]!

describe('build.bytecode "aot"', () => {
  const MODES = ["aot", true] as const
  let app: FakeApp
  let compiled: Server
  let reference: Server
  let warnings: string[]
  const directories: string[] = []

  beforeAll(async () => {
    app = await createApp(FILES, CONFIG)
    const rows: { mode: string; mb: number; buildMs: number; starts: number[]; rss: number[] }[] = []
    const warn = spyOn(console, "warn")
    try {
      // one root for both, since chunk names and hashes depend on the app's path
      for (const bytecode of MODES) {
        const began = performance.now()
        await build(await createContext({ rootDir: app.root, overrides: { build: { bytecode } } }))
        const buildMs = performance.now() - began
        const alone = await mkdtemp(join(tmpdir(), "hamur-aot-"))
        directories.push(alone)
        await copyFile(join(app.root, ".output", APP), join(alone, APP))
        const mb = (await stat(join(alone, APP))).size / 1e6
        rows.push({ mode: bytecode === "aot" ? "aot" : "bytecode", mb, buildMs, starts: [], rss: [] })
      }
      warnings = warn.mock.calls.map((call) => call.join(" ")).filter((line) => line.includes("HAMUR_W2487"))
    } finally {
      warn.mockRestore()
    }
    for (let round = 0; round < STARTS; round++) {
      for (const [at, row] of rows.entries()) {
        const server = await start(directories[at]!)
        await server.stop()
        row.starts.push(server.startMs)
        if (server.rssMb !== undefined) row.rss.push(server.rssMb)
      }
    }
    for (const { mode, mb, buildMs, starts, rss } of rows)
      console.log(
        `bun-compile ${mode}: ${mb.toFixed(1)} MB, start to first response ${median(starts).toFixed(0)} ms, RSS after it ${rss.length ? `${median(rss).toFixed(1)} MiB` : "not read"} (medians of ${STARTS}), built in ${(buildMs / 1000).toFixed(1)} s (information only)`,
      )
    compiled = await start(directories[0]!)
    reference = await start(directories[1]!)
  }, 240_000)

  afterAll(async () => {
    await compiled?.stop()
    await reference?.stop()
    for (const directory of directories) await rm(directory, { recursive: true, force: true })
    await app?.cleanup()
  })

  test("the executable, copied alone, answers as the one with bytecode does", async () => {
    const png = (await answer(compiled, "/")).body.match(/\/_hamur\/big-[a-z0-9]+\.png/)?.[0]
    expect(png).toBeDefined()
    for (const path of [
      "/",
      "/items/7",
      "/prehydrate",
      "/missing",
      "/robots.txt",
      "/img/a.txt",
      png!,
      "/api/info",
      "/api/lazy",
      "/api/generated",
    ])
      expect({ path, ...(await answer(compiled, path)) }).toEqual({ path, ...(await answer(reference, path)) })
  })

  test("it renders a page per request", async () => {
    const page = await answer(compiled, "/items/7")
    expect(page.status).toBe(200)
    expect(page.body).toContain("<h1>item 7</h1>")
    expect((await answer(compiled, "/items/8")).body).toContain("<h1>item 8</h1>")
  })

  test("it answers API routes", async () => {
    expect(JSON.parse((await answer(compiled, "/api/info")).body)).toEqual({ standalone: true, port: "string" })
    const echoed = await answer(compiled, "/api/echo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ a: 1 }),
    })
    expect(JSON.parse(echoed.body)).toEqual({ got: { a: 1 } })
  })

  test("it serves an embedded public file, with 304 and 206", async () => {
    const robots = await answer(compiled, "/robots.txt")
    expect(robots).toMatchObject({ status: 200, body: FILES["public/robots.txt"] })
    expect(robots.etag).toMatch(/^"[0-9a-f]+-[0-9a-f]{16}"$/)
    const url = new URL("/robots.txt", compiled.origin)
    expect((await fetch(url, { headers: { "if-none-match": robots.etag! } })).status).toBe(304)
    const ranged = await fetch(url, { headers: { range: "bytes=0-3" } })
    expect({ status: ranged.status, body: await ranged.text() }).toEqual({ status: 206, body: "User" })
  })

  test("import() of a route module and new Function run", async () => {
    expect((await answer(compiled, "/api/lazy")).body).toBe("about")
    expect((await answer(compiled, "/api/generated")).body).toBe("3")
  })

  test("a function written into the page as a script keeps its source", async () => {
    const { body } = await answer(compiled, "/prehydrate")
    expect(body).toContain('<section data-hamur-p="p0">marked</section>')
    expect(body).toContain("document.documentElement.dataset.seen")
    expect(body).not.toContain("[native code]")
  })

  test("the build prints no warning about Hamur's own server code", () => {
    expect(warnings).toEqual([])
  })
})
