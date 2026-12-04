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

async function chunkMap(hamur?: HamurContext) {
  const root = await mkdtemp(join(tmpdir(), "hamur-ignore-list-"))
  dirs.push(root)
  await mkdir(join(root, "node_modules/lib"), { recursive: true })
  await writeFile(join(root, "node_modules/lib/index.mjs"), `export const lib = () => "lib" + globalThis.marker;\n`)
  await writeFile(
    join(root, "entry.ts"),
    `import { lib } from "./node_modules/lib/index.mjs";\nexport const value = lib();\n`,
  )
  const outdir = join(root, "out")
  await runBuild(
    { entrypoints: [join(root, "entry.ts")], root, outdir, target: "bun", sourcemap: "linked" },
    "server",
    hamur,
  )
  return JSON.parse(await readFile(join(outdir, "entry.js.map"), "utf8")) as {
    sources: string[]
    x_google_ignoreList?: number[]
  }
}

const dev = (build: object) => ({ options: { dev: true, build } }) as unknown as HamurContext

test("a dev server chunk map lists its node_modules source and not the app source", async () => {
  const map = await chunkMap(dev({}))
  const lib = map.sources.findIndex((source) => source.includes("node_modules/lib/"))
  const app = map.sources.findIndex((source) => source.endsWith("entry.ts"))
  expect(lib).toBeGreaterThanOrEqual(0)
  expect(app).toBeGreaterThanOrEqual(0)
  expect(map.x_google_ignoreList).toEqual([lib])
})

test("build.sourcemapIgnoreList: false leaves the chunk map without a list", async () => {
  expect(await chunkMap(dev({ sourcemapIgnoreList: false }))).not.toHaveProperty("x_google_ignoreList")
})
