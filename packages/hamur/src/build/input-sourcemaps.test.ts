import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { runBuild } from "./shared.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const WRITTEN = "<page>\n  <script>globalThis.marker = 1</script>\n</page>\n"
const MAP = { version: 3, sources: ["page.ui"], sourcesContent: [WRITTEN], names: [], mappings: "AACA" }

const compiler: Bun.BunPlugin = {
  name: "compiler",
  setup(build) {
    build.onLoad({ filter: /\.ui$/ }, () => ({
      contents: `globalThis.marker = 1;\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(MAP))}\n`,
      loader: "js",
    }))
  },
}

async function contentOf(label: "client" | "server" | "worker", dev: boolean): Promise<string | null | undefined> {
  const root = await mkdtemp(join(tmpdir(), "hamur-input-maps-"))
  dirs.push(root)
  await mkdir(join(root, "app"))
  await writeFile(join(root, "app/page.ui"), WRITTEN)
  await writeFile(join(root, "entry.ts"), `import "./app/page.ui";\n`)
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
  const map = JSON.parse(await readFile(join(outdir, "entry.js.map"), "utf8")) as {
    sources: string[]
    sourcesContent: Array<string | null>
  }
  return map.sourcesContent[map.sources.indexOf("../app/page.ui")]
}

test.each(["client", "server", "worker"] as const)(
  "a production %s map holds the file a plugin compiled, not what it compiled to",
  async (label) => {
    expect(await contentOf(label, false)).toBe(WRITTEN)
  },
)

test("a dev map holds the compiled code with its inline map, which the error overlay follows", async () => {
  expect(await contentOf("server", true)).toStartWith("globalThis.marker = 1;\n//# sourceMappingURL=data:")
})
