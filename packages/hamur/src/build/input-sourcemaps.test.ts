import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { decodeInlineMap, splitInlineMap, type SourceMapV3 } from "../shared/sourcemap.ts"
import { runBuild } from "./shared.ts"
import { runWorkerBuild } from "./workers.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const WRITTEN = "<page>\n  globalThis.marker = 1;\n  globalThis.key = 'server text';\n</page>\n"
const PUBLISHED = `      \n  globalThis.marker = 1;\n${" ".repeat(33)}\n       \n`
const MAP = { version: 3, sources: ["page.ui"], sourcesContent: [WRITTEN], names: [], mappings: "AACE" }

const compiler: Bun.BunPlugin = {
  name: "compiler",
  setup(build) {
    build.onLoad({ filter: /\.ui$/ }, () => ({
      contents: `globalThis.marker = 1;\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(MAP))}\n`,
      loader: "js",
    }))
  },
}

async function app(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-input-maps-"))
  dirs.push(root)
  await mkdir(join(root, "app"))
  await writeFile(join(root, "app/page.ui"), WRITTEN)
  await writeFile(join(root, "entry.ts"), `import "./app/page.ui";\n`)
  return root
}

type Side = "client" | "server"

async function mapOf(label: Side, dev: boolean, root: string) {
  const outdir = join(root, "out")
  await runBuild(
    {
      entrypoints: [join(root, "entry.ts")],
      root,
      outdir,
      target: label === "server" ? "bun" : "browser",
      sourcemap: "linked",
      plugins: [compiler],
    },
    label,
    { options: { dev, build: { drop: {} } } } as unknown as HamurContext,
  )
  return JSON.parse(await readFile(join(outdir, "entry.js.map"), "utf8")) as {
    sources: string[]
    sourcesContent: Array<string | null>
  }
}

async function contentOf(label: Side, dev: boolean): Promise<string | null | undefined> {
  const map = await mapOf(label, dev, await app())
  return map.sourcesContent[map.sources.findIndex((source) => source.endsWith("app/page.ui"))]
}

test.each(["client", "server"] as const)(
  "a production %s map in a project reached through a symlink names the file from the map's folder",
  async (label) => {
    const link = join(await realpath(await app()), "link")
    await symlink(await realpath(await app()), link)
    expect((await mapOf(label, false, link)).sources).toContain("../app/page.ui")
  },
)

test("a production server map holds the file a plugin compiled, not what it compiled to", async () => {
  expect(await contentOf("server", false)).toBe(WRITTEN)
})

test("a production client map holds only the lines of that file that are in the compiled code", async () => {
  expect(await contentOf("client", false)).toBe(PUBLISHED)
})

test("an inline client map, and a worker's map, hold no more", async () => {
  const root = await app()
  const hamur = { options: { dev: false, rootDir: root, build: { drop: {} } } } as unknown as HamurContext
  const config: Bun.BuildConfig = {
    entrypoints: [join(root, "entry.ts")],
    root,
    target: "browser",
    plugins: [compiler],
  }
  const outdir = join(root, "inline")
  await runBuild({ ...config, outdir, sourcemap: "inline" }, "client", hamur)
  const { encoded } = splitInlineMap(await readFile(join(outdir, "entry.js"), "utf8"))
  expect(decodeInlineMap(encoded!)!.sourcesContent).toContain(PUBLISHED)
  const worker = await runWorkerBuild(hamur, { ...config, sourcemap: "external" })
  expect((JSON.parse(worker.map!) as SourceMapV3).sourcesContent).toContain(PUBLISHED)
})

test("a dev map holds the compiled code with its inline map, which the error overlay follows", async () => {
  expect(await contentOf("server", true)).toStartWith("globalThis.marker = 1;\n//# sourceMappingURL=data:")
})
