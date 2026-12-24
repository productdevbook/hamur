import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { build as buildApp } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createSourceMapper, type SourceMapV3 } from "../packages/hamur/src/shared/sourcemap.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { STARTED, writeManyPages, writeManyPagesAndIsland } from "./utils/many-pages.ts"
import { staticGraph } from "./utils/static-graph.ts"

const THROWS: Record<string, string> = {
  "app/parts/part5.js": `const kept = \`text
//# sourceMappingURL=kept.map\`;

export function explodeLoudly(value) {
  if (value) throw new Error("boom in part 5" + kept);
}
globalThis.explodeLoudly = explodeLoudly;
export const part5 = () => "part 5";
`,
}

const RUNTIME = "#hamur/islands"
const APP = "hamur/src/runtime/island-app.ts"
const LIBRARY = "adapter-react/src/runtime/island.ts"
/** What an island page has loaded at each step, by the end of each chunk's entry point: the island app and the library load before an island of React. */
const ISLAND_STEPS = [
  [RUNTIME],
  [RUNTIME, APP],
  [RUNTIME, APP, LIBRARY],
  [RUNTIME, APP, LIBRARY, "app/islands/Box.jsx"],
]

function loadedModules({ outputs }: Bun.BuildMetafile, entries: readonly string[]): Set<string> {
  const name = (path: string) => path.replace(/^\.\//, "")
  const chunks = new Map(Object.entries(outputs).map(([path, chunk]) => [name(path), chunk]))
  const loaded = new Set(
    entries.map((entry) => {
      const found = [...chunks].find(([, { entryPoint }]) => entryPoint?.endsWith(entry))
      if (!found) throw new Error(`no chunk for ${entry}`)
      return found[0]
    }),
  )
  for (const path of loaded)
    for (const { path: to, kind } of chunks.get(path)!.imports)
      if (kind === "import-statement" && chunks.has(name(to))) loaded.add(name(to))
  const modules = [...loaded].flatMap((path) =>
    Object.entries(chunks.get(path)!.inputs).flatMap(([input, { bytesInOutput }]) => (bytesInOutput ? [input] : [])),
  )
  return new Set(modules)
}

test("an island page loads no module it did not load before the start's chunks were joined", async () => {
  let plain: Bun.BuildMetafile | undefined
  const bundle = Bun.build
  const build = spyOn(Bun, "build").mockImplementation(async (config) => {
    const output = await bundle(config)
    if (Object.values(output.metafile?.outputs ?? {}).some(({ entryPoint }) => entryPoint?.endsWith(RUNTIME)))
      plain = structuredClone(output.metafile)
    return output
  })
  let written: Bun.BuildMetafile | undefined
  let app: Fixture | undefined
  try {
    app = await buildFixture("basic-react", {
      prepare: writeManyPagesAndIsland,
      config: { build: { minChunkSize: 0 }, hooks: { "build:done": ({ client }) => void (written = client.metafile) } },
    })
  } finally {
    build.mockRestore()
    await app?.close()
  }
  expect(Object.keys(written!.outputs).length).toBeLessThan(Object.keys(plain!.outputs).length)
  for (const step of ISLAND_STEPS) {
    const before = loadedModules(plain!, step)
    expect(
      [...loadedModules(written!, step)].filter((input) => !before.has(input)),
      step.at(-1),
    ).toEqual([])
  }
}, 240_000)

test("a joined file that cannot be written fails the build with the error of the file system", async () => {
  const taken: Bun.BunPlugin = {
    name: "taken",
    setup(build) {
      if (build.config.target === "browser")
        build.onEnd(() => mkdir(join(build.config.outdir!, "start-0.js"), { recursive: true }) as Promise<never>)
    },
  }
  const app = buildFixture("basic-react", { prepare: writeManyPages, config: { build: { plugins: [taken] } } })
  expect(await app.then((built) => built.close(), String)).toContain("EISDIR")
}, 240_000)

const scriptsOf = async (root: string) =>
  (await readdir(join(root, ".output/public/_hamur"))).filter((file) => file.endsWith(".js")).sort()

test("what the router options import() before the app's modules keeps its own order", async () => {
  const app = await buildFixture("basic-react", {
    prepare: (root) =>
      writeManyPages(root, {
        "app/router.options.js": 'import("./late.js");\nexport default {};\n',
        "app/late.js": `import { part1 } from "./parts/part1.js";
import { part0 } from "./parts/part0.js";
globalThis.late = [part1(), part0()];
`,
      }),
  })
  try {
    const dir = join(app.root, ".output/public/_hamur")
    const texts = await Promise.all((await scriptsOf(app.root)).map((file) => readFile(join(dir, file), "utf8")))
    const holder = (part: number) => texts.findIndex((text) => new RegExp(`["'\`]part ${part}["'\`]`).test(text))
    expect(new Set([0, 1, 2].map(holder)).size).toBe(3)
    expect(new Set([2, 3, 4, 5, 6, 7, 8, 9].map(holder)).size).toBe(1)
  } finally {
    await app.close()
  }
}, 240_000)

describe("an app of many pages that share modules", () => {
  let app: Fixture
  let metafile: Bun.BuildMetafile
  const config = {
    build: { sri: "sha384" as const, sourcemap: { client: "linked" as const } },
    hooks: { "build:done": ({ client }: { client: Bun.BuildOutput }) => void (metafile ??= client.metafile!) },
  }
  const build = () => buildFixture("basic-react", { prepare: (root) => writeManyPages(root, THROWS), config })
  beforeAll(async () => {
    app = await build()
  }, 240_000)
  afterAll(() => app?.close())

  test("a page's document loads one script for the modules the error page names, not one for each", async () => {
    for (const path of ["/", "/p1", "/p23"]) {
      const files = await staticGraph(app.root, await app.html(path))
      const texts = await Promise.all(files.map(async ({ url }) => (await app.fetch(url)).text()))
      const holders = Array.from({ length: STARTED }, (_, part) =>
        texts.flatMap((text, at) => (new RegExp(`["'\`]part ${part}["'\`]`).test(text) ? [at] : [])),
      )
      expect(new Set(holders.flat()).size).toBe(1)
      expect(holders.every((at) => at.length === 1)).toBe(true)
    }
  })

  test("a page links the app's stylesheets once each and no other", async () => {
    const html = await app.html("/p1")
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)
    const texts = await Promise.all(links.map(async (url) => (await app.fetch(url)).text()))
    expect(texts.join("\n").match(/color:/g)).toHaveLength(2)
  })

  test("the manifest, the preloads and the integrity name every script on the disk and no other", async () => {
    const manifest = JSON.parse(await readFile(join(app.root, ".output/server/manifest.json"), "utf8")) as {
      importMap: Record<string, string>
      integrity: Record<string, string>
    }
    const graph = JSON.parse(
      await readFile(join(app.root, ".output/public", manifest.importMap["#hamur-chunk/graph"]!), "utf8"),
    ) as { files: string[] }
    const disk = await scriptsOf(app.root)
    const mapped = Object.values(manifest.importMap).map((url) => basename(url))
    const named = new Set(
      [...mapped, ...graph.files.map((file) => `${file}.js`)].filter((file) => file.endsWith(".js")),
    )
    expect([...named].sort()).toEqual(disk)
    expect(
      Object.keys(metafile.outputs)
        .filter((path) => path.endsWith(".js"))
        .map((path) => basename(path))
        .sort(),
    ).toEqual(disk)
    for (const file of disk) {
      const text = await readFile(join(app.root, ".output/public/_hamur", file))
      const hash = new Bun.CryptoHasher("sha384").update(text).digest("base64")
      expect(manifest.integrity[`/_hamur/${file}`], file).toBe(`sha384-${hash}`)
    }
    const html = await app.html("/p1")
    const preloads = [...html.matchAll(/<link rel="modulepreload"[^>]*?href="([^"]+)"/g)].map((match) => match[1]!)
    expect(preloads.length).toBeGreaterThan(0)
    for (const url of preloads) expect(disk).toContain(basename(url))
  })

  test("a second build gives the same names, and an edit of a shared module renames the file that holds it", async () => {
    const again = await build()
    try {
      const before = await scriptsOf(app.root)
      expect(await scriptsOf(again.root)).toEqual(before)
      const part = join(again.root, "app/parts/part2.js")
      await writeFile(part, (await readFile(part, "utf8")).replace("part 2", "part two"))
      await buildApp(await createContext({ rootDir: again.root, overrides: config }))
      const after = await scriptsOf(again.root)
      const holding = async (root: string, files: string[], text: string) => {
        const found: string[] = []
        for (const file of files)
          if ((await readFile(join(root, ".output/public/_hamur", file), "utf8")).includes(text)) found.push(file)
        return found
      }
      const [old] = await holding(app.root, before, "part 2")
      const [renamed] = await holding(again.root, after, "part two")
      expect(renamed).toBeDefined()
      expect(renamed).not.toBe(old)
      expect(after).not.toContain(old!)
      expect(after.filter((file) => !before.includes(file))).toEqual([renamed!])
    } finally {
      await again.close()
    }
  }, 240_000)

  test("the map of a joined file leads to the app's file, line and name, with its text", async () => {
    const dir = join(app.root, ".output/public/_hamur")
    let checked = 0
    for (const file of await scriptsOf(app.root)) {
      const code = await readFile(join(dir, file), "utf8")
      const at = code.indexOf("boom in part 5")
      if (at === -1) continue
      const map = JSON.parse(await readFile(join(dir, `${file}.map`), "utf8")) as SourceMapV3
      const inputs = Object.keys(metafile.outputs[`./${file}`]!.inputs)
      expect(inputs.length).toBeGreaterThanOrEqual(STARTED)
      const line = code.slice(0, at).split("\n").length
      const found = createSourceMapper(map)(line, at - code.lastIndexOf("\n", at))!
      expect(realpathSync(resolve(dir, found.source))).toBe(realpathSync(join(app.root, "app/parts/part5.js")))
      expect(found.line).toBe(THROWS["app/parts/part5.js"]!.split("\n").findIndex((text) => text.includes("boom")) + 1)
      expect(found.content).toBe(THROWS["app/parts/part5.js"]!)
      expect(map.names).toContain("explodeLoudly")
      expect(code).toContain("//# sourceMappingURL=kept.map")
      checked++
    }
    expect(checked).toBe(1)
  })

  test("the map of a page keeps the page's text as it is", async () => {
    const dir = join(app.root, ".output/public/_hamur")
    const source = await readFile(join(app.root, "app/pages/p1.jsx"), "utf8")
    const maps = (await readdir(dir)).filter((file) => file.endsWith(".map"))
    const texts = await Promise.all(
      maps.map(
        async (file) => (JSON.parse(await readFile(join(dir, file), "utf8")) as SourceMapV3).sourcesContent ?? [],
      ),
    )
    expect(texts.flat().filter((text) => text?.includes('push("page1")'))).toEqual([source])
  })
})
