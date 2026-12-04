import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../../../tests/utils/app.ts"
import { countCrossings, type Crossing } from "../../../../tests/utils/count-loads.ts"
import { createDevAssets } from "../dev/assets.ts"
import { createSsrWorkers, ssrBuildConfig } from "../dev/ssr.ts"
import { addBunPlugin, addTransform, defineModule } from "../kit/index.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { runBuild } from "./shared.ts"

const FIXTURES = join(import.meta.dir, "../../../../tests/fixtures")
const HAMUR = /^(?:hamur|@hamur\/)/
const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function loadsByPath(crossings: Crossing[], plugin: (name: string) => boolean): Map<string, string[]> {
  const byPath = new Map<string, string[]>()
  for (const crossing of crossings) {
    if (crossing.hook !== "onLoad" || crossing.namespace !== "file" || !plugin(crossing.plugin)) continue
    byPath.set(crossing.path, [...(byPath.get(crossing.path) ?? []), crossing.plugin])
  }
  return byPath
}

async function stage(fixture: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-one-load-"))
  roots.push(root)
  await cp(join(FIXTURES, fixture), root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

function repeated(crossings: Crossing[]): Array<[string, string[]]> {
  const byPath = new Map<string, string[]>()
  for (const crossing of crossings) {
    if (crossing.hook !== "onLoad" || crossing.namespace !== "file" || !HAMUR.test(crossing.plugin)) continue
    const key = `${crossing.build}:${crossing.path}`
    byPath.set(key, [...(byPath.get(key) ?? []), crossing.plugin])
  }
  return [...byPath].filter(([, plugins]) => plugins.length > 1)
}

test("in the dev SSR build of conformance-html each file crosses one Hamur onLoad, and an addBunPlugin plugin once per .tsx next to it", async () => {
  const root = await stage("conformance-html")
  await mkdir(join(root, "app/utils"), { recursive: true })
  await writeFile(join(root, "app/utils/one-load-marker.tsx"), `export const marker: string = "__MARK__";\n`)
  await writeFile(
    join(root, "app/pages/one-load.ts"),
    `import { marker } from "../utils/one-load-marker.tsx";\nexport default () => marker;\n`,
  )
  const module = defineModule({
    meta: { name: "one-load-test" },
    setup() {
      addBunPlugin({
        name: "count-tsx",
        setup(build) {
          build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => ({
            contents: (await Bun.file(path).text()).replace("__MARK__", "__PLUGIN__"),
            loader: "tsx",
          }))
        },
      })
      addTransform({
        name: "after-plugin",
        filter: { id: /one-load-marker\.tsx$/, code: /__PLUGIN__/ },
        transform: (code) => code.replace("__PLUGIN__", "__CHAINED__"),
      })
    },
  })
  const hamur = await createContext({ rootDir: root, dev: true, overrides: { modules: [module] } })
  const assets = createDevAssets(hamur)
  const devDir = join(hamur.options.buildDir, "dev")
  createSsrWorkers(hamur, devDir, [assets.serverQuery, assets.serverWasm, assets.plugin])
  const outdir = join(devDir, "one-load")
  const { crossings } = await countCrossings(() =>
    runBuild(
      ssrBuildConfig(hamur, outdir, [assets.serverQuery, assets.serverWasm, assets.plugin], assets.url),
      "server",
      hamur,
    ),
  )

  const hamurLoads = loadsByPath(crossings, (name) => HAMUR.test(name))
  expect(hamurLoads.size).toBeGreaterThan(0)
  expect([...hamurLoads].filter(([, plugins]) => plugins.length > 1)).toEqual([])

  const otherLoads = loadsByPath(crossings, (name) => !HAMUR.test(name))
  const tsx = [...otherLoads.keys()].filter((path) => path.endsWith(".tsx"))
  expect(tsx.length).toBeGreaterThan(0)
  expect([...otherLoads].filter(([path, plugins]) => !path.endsWith(".tsx") || plugins.join() !== "count-tsx")).toEqual(
    [],
  )

  const files = (await readdir(outdir, { recursive: true })).filter((file) => file.endsWith(".mjs"))
  const output = (await Promise.all(files.map((file) => Bun.file(join(outdir, file)).text()))).join("\n")
  expect(output).toContain("__CHAINED__")
}, 60_000)

test("the dev SSR list of conformance-react crosses each file one Hamur onLoad", async () => {
  const root = await stage("conformance-react")
  const hamur = await createContext({ rootDir: root, dev: true })
  const assets = createDevAssets(hamur)
  const devDir = join(hamur.options.buildDir, "dev")
  createSsrWorkers(hamur, devDir, [assets.serverQuery, assets.serverWasm, assets.plugin])
  const outdir = join(devDir, "one-load")
  const { crossings } = await countCrossings(() =>
    runBuild(
      ssrBuildConfig(hamur, outdir, [assets.serverQuery, assets.serverWasm, assets.plugin], assets.url),
      "server",
      hamur,
    ),
  )
  expect(crossings.some((crossing) => crossing.hook === "onLoad" && HAMUR.test(crossing.plugin))).toBe(true)
  expect(repeated(crossings)).toEqual([])
}, 60_000)

const PRODUCTION = [
  "conformance-react",
  "conformance-vue",
  "conformance-svelte",
  "conformance-solid",
  "conformance-preact",
  "conformance-html",
]

for (const fixture of PRODUCTION) {
  test(`the production client and server builds of ${fixture} cross each file one Hamur onLoad`, async () => {
    const hamur = await createContext({ rootDir: await stage(fixture) })
    const { crossings } = await countCrossings(() => build(hamur))
    expect(crossings.some((crossing) => crossing.hook === "onLoad" && HAMUR.test(crossing.plugin))).toBe(true)
    expect(repeated(crossings)).toEqual([])
  }, 120_000)
}

test("the client build of islands-html-mixed crosses each file one Hamur onLoad", async () => {
  const hamur = await createContext({ rootDir: await stage("islands-html-mixed") })
  const { crossings } = await countCrossings(() => buildClient(hamur))
  expect(crossings.some((crossing) => crossing.hook === "onLoad" && HAMUR.test(crossing.plugin))).toBe(true)
  expect(repeated(crossings)).toEqual([])
}, 120_000)
