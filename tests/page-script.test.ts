import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, linkPackages, type Fixture } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const TAG = /<script\b[^>]*\bdata-hamur-script\b[^>]*>/
/** What a page the client hydrates holds in the tag's place. */
const LINK = /<link rel="modulepreload"[^>]*\bdata-hamur-script\b[^>]*>/
const srcOf = (html: string): string | undefined => html.match(TAG)?.[0].match(/\bsrc="([^"]+)"/)?.[1]
const hrefOf = (html: string): string | undefined => html.match(LINK)?.[0].match(/\bhref="([^"]+)"/)?.[1]
const imported = (code: string) => new Bun.Transpiler({ loader: "js" }).scanImports(code)

describe("a built app without Hamur's scripts", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("page-script", { config: { app: { scripts: false } } })
  }, 120_000)
  afterAll(() => fixture?.close())

  test("the page names the page script, whose file is served and holds its imports, the public env value and nothing of Hamur", async () => {
    const src = srcOf(await fixture.html("/"))!
    expect(src).toMatch(/^\/_hamur\/toggle-[0-9a-f]{16}\.js$/)
    const response = await fixture.fetch(src)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toStartWith("text/javascript")
    const code = await response.text()
    expect(code).toBe(await readFile(join(fixture.root, ".output/public", src), "utf8"))
    expect(code).toContain("theme-key")
    expect(code).toContain("brand-of-the-build")
    expect(code).not.toContain("hamur")
    expect(imported(code)).toEqual([])
  })
})

type Row = { path: string; firstLoad: { gzip: number; files: string[] }; scripts?: string[] }

test("the route report counts the page script of a script-free page, and a build restored from the cache prints the same", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-page-script-report-"))
  const build = async () => {
    const child = Bun.spawn([process.execPath, CLI, "build", root, "--preset", "bun"], {
      env: { ...cliEnv(), NODE_ENV: "production" },
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect(code, out + err).toBe(0)
    const report = (await Bun.file(join(root, ".output/report.json")).json()) as { routes: Row[] }
    return { out, route: report.routes.find((row) => row.path === "/")! }
  }
  try {
    await cp(join(import.meta.dir, "fixtures/page-script"), root, { recursive: true })
    await writeFile(
      join(root, "hamur.config.ts"),
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "html", app: { scripts: false }, build: { cache: true } }))\n',
    )
    await linkPackages(root)
    const first = await build()
    expect(first.route.scripts).toEqual(["app/components/toggle.ts"])
    expect(first.route.firstLoad.files).toEqual([expect.stringMatching(/^public\/_hamur\/toggle-[0-9a-f]{16}\.js$/)])
    expect(first.route.firstLoad.gzip).toBeGreaterThan(0)
    expect(first.out).not.toMatch(/∅ \/ +0 B/)
    const manifest = (await Bun.file(join(root, ".output/server/manifest.json")).json()) as {
      pageScripts?: Record<string, Array<{ source: string; url?: string }>>
    }
    expect(Object.values(manifest.pageScripts ?? {})).toEqual([
      [
        {
          source: "app/components/toggle.ts",
          url: expect.stringMatching(/^\/_hamur\/toggle-[0-9a-f]{16}\.js$/),
        },
      ],
    ])

    const second = await build()
    expect(second.out).toContain("Build cache: restored")
    expect(second.route).toEqual(first.route)
    expect(second.out.split("Routes:")[1]).toBe(first.out.split("Routes:")[1])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 180_000)

test("hamur dev serves the page script with an inline source map and reloads the page when it or a file it imports is saved", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-page-script-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  let log = ""
  const until = async <T>(read: () => Promise<T | undefined>, what: string): Promise<T> => {
    const end = Date.now() + 20_000
    while (Date.now() < end) {
      const value = await read().catch(() => undefined)
      if (value !== undefined) return value
      await Bun.sleep(50)
    }
    throw new Error(`Timed out waiting for ${what}\n${log}`)
  }
  try {
    await cp(join(import.meta.dir, "fixtures/page-script"), root, { recursive: true })
    await linkPackages(root)
    child = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
      env: cliEnv(),
      cwd: root,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const origin = await until(async () => log.match(/Local: (\S+?)\/?\n/)?.[1], "the dev server")
    const scriptWith = (text: string) =>
      until(async () => {
        const html = await (await fetch(`${origin}/`, { headers: { accept: "text/html" } })).text()
        const src = hrefOf(html)
        if (src === undefined) return undefined
        const code = await (await fetch(new URL(src, origin))).text()
        return code.includes(text) ? { html, code } : undefined
      }, `a page script with ${text}`)

    const first = await scriptWith("theme-key")
    expect(first.html.match(TAG)).toBeNull()
    expect(first.html.match(LINK)![0]).not.toContain("integrity")
    expect(imported(first.code)).toEqual([])
    const map = first.code.match(/\/\/# sourceMappingURL=data:application\/json;base64,(\S+)/)?.[1]
    const { sources } = JSON.parse(atob(map!)) as { sources: string[] }
    expect(sources).toContainEqual(expect.stringMatching(/^file:\/\/\/.*\/app\/components\/toggle\.ts$/))
    expect(sources).toContainEqual(expect.stringMatching(/^file:\/\/\/.*\/app\/lib\/theme\.ts$/))

    const reloads = () => log.split("Reloading the browser").length
    const reloadsOn = async (file: string, from: string, to: string) => {
      await Bun.sleep(1200)
      const before = reloads()
      const path = join(root, file)
      await writeFile(path, (await readFile(path, "utf8")).replace(from, to))
      await scriptWith(to)
      await until(async () => reloads() > before || undefined, `the reload after ${file}`)
    }
    await reloadsOn("app/lib/theme.ts", "theme-key", "helper-saved")
    await reloadsOn("app/components/toggle.ts", "[data-toggle]", "[data-saved]")
  } finally {
    if (child) await stopProcess(child)
    await rm(root, { recursive: true, force: true })
  }
}, 120_000)
