import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { skewDir } from "./skew.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const page = (text: string) => `export default () => "<h1>${text}</h1>";`

async function app(keep: number | undefined): Promise<FakeApp> {
  const config =
    keep === undefined
      ? `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`
      : `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", skewProtection: { keep: ${keep} } }));`
  const created = await createApp({ "app/pages/index.ts": page("one") }, config)
  apps.push(created)
  return created
}

/** Builds the app with `text` on its page; the build id, the entry chunk and every file below `.output/public/_hamur/`. */
async function buildWith(
  created: FakeApp,
  text: string,
): Promise<{ buildId: string; time: number; entry: string; files: string[]; cache: string }> {
  await created.write("app/pages/index.ts", page(text))
  const hamur = await createContext({ rootDir: created.root })
  await build(hamur)
  const { buildId, time } = JSON.parse(await readFile(join(created.root, ".output/public/_version.json"), "utf8")) as {
    buildId: string
    time: number
  }
  const files = await Array.fromAsync(
    new Bun.Glob("**/*").scan({ cwd: join(created.root, ".output/public/_hamur"), dot: true, onlyFiles: true }),
  )
  const { entry } = (await Bun.file(join(created.root, ".output/server/manifest.json")).json()) as { entry: string }
  return { buildId, time, entry, files: files.sort(), cache: skewDir(hamur.options.cacheDir) }
}

const builds = async (cache: string) =>
  JSON.parse(await readFile(join(cache, "builds.json"), "utf8")) as Array<{ buildId: string; time: number }>

const savedFiles = async (cache: string, buildId: string) =>
  (await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: join(cache, buildId), dot: true, onlyFiles: true }))).sort()

test("with keep 1 the second build's output still holds every client file of the first, and the third drops the first", async () => {
  const created = await app(1)
  const first = await buildWith(created, "one")
  expect(await savedFiles(first.cache, first.buildId)).toEqual(first.files)
  expect(await builds(first.cache)).toEqual([{ buildId: first.buildId, time: first.time }])

  const second = await buildWith(created, "two")
  expect(second.buildId).not.toBe(first.buildId)
  expect(existsSync(join(created.root, ".output/public", first.entry))).toBe(true)
  const own = await savedFiles(second.cache, second.buildId)
  expect(own.some((file) => !first.files.includes(file))).toBe(true)
  expect(second.files).toEqual([...new Set([...own, ...first.files])].sort())
  expect((await builds(second.cache)).map((entry) => entry.buildId)).toEqual([second.buildId, first.buildId])

  const third = await buildWith(created, "three")
  expect((await builds(third.cache)).map((entry) => entry.buildId)).toEqual([third.buildId, second.buildId])
  expect(existsSync(join(third.cache, first.buildId))).toBe(false)
  for (const file of own) expect(third.files).toContain(file)
  for (const file of first.files.filter((name) => !own.includes(name))) expect(third.files).not.toContain(file)
}, 180_000)

test("a rebuild of the same client replaces its entry, and keep 0 saves nothing", async () => {
  const created = await app(2)
  const first = await buildWith(created, "one")
  const again = await buildWith(created, "one")
  expect(again.time).toBe(first.time)
  expect(await builds(first.cache)).toEqual([{ buildId: first.buildId, time: first.time }])

  const off = await app(undefined)
  const plain = await buildWith(off, "one")
  expect(existsSync(plain.cache)).toBe(false)
}, 180_000)
