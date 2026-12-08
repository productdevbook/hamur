import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { inspectModule } from "../../hamur/src/build/inspect.ts"
import { buildFixture, linkPackages, type Fixture, type FixtureOptions } from "../../../tests/utils/app.ts"
import { compileLibrary } from "./library.ts"

const ADAPTER = join(import.meta.dir, "..")
const FIXTURE = join(import.meta.dir, "../../../tests/fixtures/qwik-build")

async function prepare(root: string): Promise<void> {
  const compiled = await compileLibrary(join(root, "qwik-badge"), ADAPTER)
  const dist = join(root, "node_modules/qwik-badge/dist")
  await mkdir(dist, { recursive: true })
  await writeFile(
    join(root, "node_modules/qwik-badge/package.json"),
    await readFile(join(root, "qwik-badge/package.json")),
  )
  await writeFile(join(dist, "badge.qwik.mjs"), compiled.get(join(root, "qwik-badge/src/badge.tsx"))!)
}

const closers: Array<() => Promise<unknown>> = []
afterAll(async () => {
  for (const close of closers) await close()
})

async function built(options: FixtureOptions): Promise<Fixture> {
  const fixture = await buildFixture("qwik-build", { ...options, prepare })
  closers.push(() => fixture.close())
  return fixture
}

async function written(fixture: Fixture): Promise<{ base: string; chunks: string[] }> {
  const html = await fixture.html("/")
  const base = /q:base="([^"]*)"/.exec(html)?.[1] ?? ""
  const chunks = [...html.matchAll(/([\w.-]+\.js)#s_\w+/g)].map(([, chunk]) => chunk!)
  return { base, chunks }
}

test("with app.buildAssetsDir the page's base and its chunks are under it", async () => {
  const fixture = await built({ config: { app: { buildAssetsDir: "/assets/" } } })
  const { base, chunks } = await written(fixture)
  expect(base).toBe("/assets/")
  expect(chunks.length).toBeGreaterThan(0)
  for (const chunk of chunks)
    expect(await Bun.file(join(fixture.root, ".output/public/assets", chunk)).exists()).toBe(true)
}, 180_000)

test("with app.cdnURL the page's base is the CDN's prefix", async () => {
  const fixture = await built({ config: { app: { cdnURL: "https://cdn.example.com/" } } })
  expect((await written(fixture)).base).toBe("https://cdn.example.com/_hamur/")
}, 180_000)

test("hamur inspect of a Qwik file with target server builds, with the client build's symbol mapping", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-fixture-qwik-inspect-"))
  closers.push(() => rm(root, { recursive: true, force: true }))
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$/.test(source),
  })
  await linkPackages(root)
  await prepare(root)
  const text = await inspectModule(root, "app/pages/index.tsx", "server")
  expect(text).toContain("componentQrl")
}, 180_000)

test('build.clientBundle "single" is refused before any build', async () => {
  await expect(built({ config: { build: { clientBundle: "single" } } })).rejects.toThrow(
    'HAMUR_E4706 @hamur/adapter-qwik: build.clientBundle "single" cannot build a Qwik app',
  )
}, 180_000)
