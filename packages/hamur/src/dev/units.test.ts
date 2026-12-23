import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { existsSync, realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { runBuild } from "../build/shared.ts"
import { createVfs } from "../build/vfs.ts"
import { createUnitStore, importersOf, lazyRoots, linkSignature, unitKind, unitName, unitsTouched } from "./units.ts"

type Inputs = Bun.BuildMetafile["inputs"]

const ENTRY = "hamur-virtual:#hamur/dev-server-entry"
const input = (imports: Array<[string, Bun.ImportKind?]>, format: "esm" | "cjs" | "json" | "css" = "esm") => ({
  bytes: 1,
  format,
  imports: imports.map(([path, kind = "import-statement"]) => ({ path, kind, original: path })),
})

const graph: Inputs = {
  [ENTRY]: input([["hamur-virtual:#hamur/routes"], ["/app/app.ts"]]),
  "hamur-virtual:#hamur/routes": input([
    ["/app/pages/a.tsx", "dynamic-import"],
    ["/app/pages/b.tsx", "dynamic-import"],
  ]),
  "/app/app.ts": input([["/app/utils/shared.ts"]]),
  "/app/pages/a.tsx": input([["/app/components/leaf.tsx"], ["/app/utils/shared.ts"], ["/app/a.css"]]),
  "/app/pages/b.tsx": input([["/app/utils/shared.ts"], ["/app/data.json"], ["/node_modules/react/index.js"]]),
  "/app/components/leaf.tsx": input([]),
  "/app/utils/shared.ts": input([]),
  "/app/a.css": input([], "css"),
  "/app/data.json": input([], "json"),
  "/node_modules/react/index.js": input([], "cjs"),
  "hamur-query:/app/x.svg?raw": input([]),
}

describe("unit store graph", () => {
  test("a module is its own unit, loaded at run time, or bundled into its importers", () => {
    expect(unitKind("/app/pages/a.tsx", graph["/app/pages/a.tsx"])).toBe("unit")
    expect(unitKind(ENTRY, graph[ENTRY])).toBe("unit")
    expect(unitKind("/node_modules/react/index.js", graph["/node_modules/react/index.js"])).toBe("unit")
    expect(unitKind("/app/data.json", graph["/app/data.json"])).toBe("runtime")
    expect(unitKind("/app/a.css", graph["/app/a.css"])).toBe("inline")
    expect(unitKind("hamur-query:/app/x.svg?raw", graph["hamur-query:/app/x.svg?raw"])).toBe("inline")
  })

  test("a unit's name stays with its module and the entry is index.mjs", () => {
    expect(unitName(ENTRY, ENTRY)).toBe("index.mjs")
    expect(unitName("/app/pages/a.tsx", ENTRY)).toBe(unitName("/app/pages/a.tsx", ENTRY))
    expect(unitName("/app/pages/a.tsx", ENTRY)).toMatch(/^a-[0-9a-z]+\.mjs$/)
    expect(unitName("/app/pages/a.tsx", ENTRY)).not.toBe(unitName("/other/pages/a.tsx", ENTRY))
    expect(unitName("/node_modules/react/index.js", ENTRY, "cjs")).toMatch(/^index-[0-9a-z]+\.cjs$/)
  })

  test("a unit's links change with the module an import leads to and its format, and with those of what it bundles", () => {
    const signature = linkSignature(graph, "/app/pages/a.tsx")
    const changed = (patch: Inputs) => linkSignature({ ...graph, ...patch }, "/app/pages/a.tsx")
    expect(changed({})).toBe(signature)
    expect(changed({ "/app/components/leaf.tsx": input([], "cjs") })).not.toBe(signature)
    expect(
      changed({
        "/app/pages/a.tsx": {
          ...graph["/app/pages/a.tsx"]!,
          imports: graph["/app/pages/a.tsx"]!.imports.map((entry) =>
            entry.path === "/app/utils/shared.ts" ? { ...entry, path: "/app/utils/shared/index.ts" } : entry,
          ),
        },
        "/app/utils/shared/index.ts": input([]),
      }),
    ).not.toBe(signature)
    expect(changed({ "/app/a.css": input([["/app/b.css"]], "css"), "/app/b.css": input([], "css") })).not.toBe(
      signature,
    )
  })

  test("an edit rebuilds its own unit, and the units that bundle it, not its importers", () => {
    const importers = importersOf(graph)
    expect([...unitsTouched(graph, importers, ["/app/components/leaf.tsx"])]).toEqual(["/app/components/leaf.tsx"])
    expect([...unitsTouched(graph, importers, ["/app/a.css"])]).toEqual(["/app/pages/a.tsx"])
    expect([...unitsTouched(graph, importers, ["/app/data.json"])]).toEqual([])
  })

  test("the pages that load an edit lazily, or none when the entry imports it", () => {
    const roots = (key: string) => lazyRoots(graph, importersOf(graph), importersOf(graph, false), ENTRY, [key])
    expect(roots("/app/components/leaf.tsx")).toEqual(new Set(["/app/pages/a.tsx"]))
    expect(roots("/app/pages/b.tsx")).toEqual(new Set(["/app/pages/b.tsx"]))
    expect(roots("/app/utils/shared.ts")).toBeUndefined()
  })

  test("the pages with a renderer load an edited component of documents, whose list imports it lazily", () => {
    const list = "hamur-virtual:#hamur/markdown-components"
    const documents: Inputs = {
      ...graph,
      "/app/pages/a.tsx": { ...graph["/app/pages/a.tsx"]!, imports: input([["/node_modules/markdown.js"]]).imports },
      "/node_modules/markdown.js": input([[list]]),
      [list]: input([["/app/components/content/Alert.tsx", "dynamic-import"]]),
      "/app/components/content/Alert.tsx": input([]),
    }
    const importers = importersOf(documents, false)
    expect(
      lazyRoots(documents, importersOf(documents), importers, ENTRY, ["/app/components/content/Alert.tsx"]),
    ).toEqual(new Set(["/app/pages/a.tsx"]))
  })
})

describe("unit store", () => {
  const ID = "#hamur/units-test"
  let root = ""
  let gate: Promise<void> | undefined
  let opened: (() => void) | undefined
  let built = 0

  const hamur = () =>
    ({
      options: {
        rootDir: root,
        buildDir: join(root, ".hamur"),
        dev: true,
        build: { features: [], optimizeImports: [], drop: {}, sourcemapIgnoreList: false },
      },
    }) as unknown as HamurContext

  /** Holds the next unit build that loads `x.ts`, with the text it read, until `open` runs; `taken` once one does. */
  function hold() {
    gate = new Promise((done) => (opened = done))
    return {
      open: () => opened?.(),
      taken: async () => {
        while (gate) await Bun.sleep(10)
      },
    }
  }

  const gatePlugin: Bun.BunPlugin = {
    name: "units-test-gate",
    setup(build) {
      const units = build.config.outdir === undefined
      build.onLoad({ filter: /[\\/]x\.ts$/ }, async ({ path }) => {
        const contents = await Bun.file(path).text()
        const wait = units ? gate : undefined
        if (units) gate = undefined
        await wait
        return { contents, loader: "ts" }
      })
    },
  }

  /** Like Markdown pages: an `.page` file loads as a module that the build writes into the build folder as it starts. */
  const generatorPlugin = (): Bun.BunPlugin => ({
    name: "units-test-generator",
    setup(build) {
      const generated = join(root, ".hamur", "page.ts")
      build.onStart(async () => {
        const next = `export const page = ${JSON.stringify((await Bun.file(join(root, "about.page")).text()).trim())}\n`
        if (
          (await Bun.file(generated)
            .text()
            .catch(() => "")) !== next
        )
          await Bun.write(generated, next)
      })
      build.onLoad({ filter: /\.page$/ }, () => ({
        contents: `export { page } from ${JSON.stringify(generated)}`,
        loader: "js",
      }))
    },
  })

  function setup(quiet?: () => Promise<void>) {
    const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
    vfs.set(ID, (_target, module) =>
      [
        `import { a } from ${JSON.stringify(module.importPath(join(root, "a.ts")))}`,
        `import { x } from ${JSON.stringify(module.importPath(join(root, "x.ts")))}`,
        `import c from ${JSON.stringify(module.importPath(join(root, "c.cjs")))}`,
        `import { note } from ${JSON.stringify(module.importPath(join(root, "d.ts")))}`,
        `import { used } from "pkg"`,
        `import { page } from ${JSON.stringify(module.importPath(join(root, "about.page")))}`,
        "export async function read() { return { a, x, flag: c.flag, note: await note(), used, page } }",
      ].join("\n"),
    )
    const config = (): Bun.BuildConfig => ({
      entrypoints: [ID],
      root,
      outdir: join(root, `out-${++built}`),
      target: "bun",
      format: "esm",
      splitting: true,
      naming: { entry: "index.mjs", chunk: "[name]-[hash].mjs", asset: "assets/[name]-[hash].[ext]" },
      define: { HAMUR_UNITS_TEST_FLAG: '"on"' },
      plugins: [gatePlugin, generatorPlugin(), vfs.plugin("server")],
      metafile: true,
    })
    const dir = join(root, "units")
    const store = createUnitStore(hamur(), dir, ID, config, (file) => file, quiet)
    const whole = async () => {
      const output = await runBuild(config(), "server", hamur())
      store.adopt(output.metafile!.inputs)
      return output.metafile!.inputs
    }
    let owners = 0
    /** The entry of the store's next generation, once the store is full. */
    const next = async (files: string[] = []) => {
      for (const end = Date.now() + 20_000; Date.now() < end; await Bun.sleep(50)) {
        const entry = await store.patch(files, join(root, "generations", String(++owners)))
        if (entry) return entry
      }
      throw new Error("The unit store did not fill")
    }
    return { store, whole, next, dir, config }
  }

  /** What the entry's `read` gives in a process of its own. */
  async function run(entry: string): Promise<Record<string, string>> {
    const child = Bun.spawn([process.execPath, join(root, "run.mjs"), entry], { stdout: "pipe", stderr: "pipe" })
    const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
    if ((await child.exited) !== 0) throw new Error(err)
    return JSON.parse(out) as Record<string, string>
  }

  beforeEach(async () => {
    root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-units-")))
    gate = undefined
    await mkdir(join(root, "lib"))
    await Bun.write(join(root, "a.ts"), `export const a = "a1"\n`)
    await Bun.write(join(root, "x.ts"), `import { lib } from "./lib"\nexport const x = "x1 " + lib\n`)
    await Bun.write(join(root, "lib/index.ts"), `export const lib = "folder"\n`)
    await Bun.write(
      join(root, "c.cjs"),
      `module.exports = { flag: typeof HAMUR_UNITS_TEST_FLAG === "undefined" ? "missing" : HAMUR_UNITS_TEST_FLAG }\n`,
    )
    await Bun.write(join(root, "note.bin"), "note")
    await Bun.write(
      join(root, "d.ts"),
      `import file from "./note.bin"\nexport const note = () => Bun.file(new URL(file, import.meta.url)).text()\n`,
    )
    await Bun.write(join(root, "about.page"), "about 1\n")
    await Bun.write(
      join(root, "node_modules/pkg/package.json"),
      JSON.stringify({ name: "pkg", type: "module", main: "index.js", sideEffects: false }),
    )
    // A file of imports and one export list only: Bun skips the imports of it that the build does not use.
    await Bun.write(
      join(root, "node_modules/pkg/index.js"),
      `import { used } from "./used.js"\nimport { unused } from "./unused.js"\nexport { used, unused }\n`,
    )
    await Bun.write(join(root, "node_modules/pkg/used.js"), `export const used = "used"\n`)
    await Bun.write(join(root, "node_modules/pkg/unused.js"), `export const unused = "unused"\n`)
    await Bun.write(
      join(root, "run.mjs"),
      `const m = await import(process.argv[2]); console.log(JSON.stringify(await m.read()))\n`,
    )
  })

  afterEach(async () => {
    opened?.()
    await rm(root, { recursive: true, force: true })
  })

  test("a unit generation runs CommonJS with the build's define and finds the files a unit emitted", async () => {
    const { whole, next } = setup()
    await whole()
    expect(await run(await next())).toMatchObject({ a: "a1", x: "x1 folder", flag: "on", note: "note" })
  }, 60_000)

  test("a unit keeps an import that the whole build's tree shaking dropped", async () => {
    const { whole, next } = setup()
    await whole()
    expect((await run(await next())).used).toBe("used")
  }, 60_000)

  test("an edit reaches the module a plugin writes from the saved file into the build folder", async () => {
    const { whole, next } = setup()
    await whole()
    expect((await run(await next())).page).toBe("about 1")
    await Bun.write(join(root, "about.page"), "about 2\n")
    expect((await run(await next([join(root, "about.page")]))).page).toBe("about 2")
  }, 60_000)

  for (const [edit, before, after] of [
    [
      "using a previously unused binding",
      'import { lib, missing } from "./lib"; export const x = lib',
      'import { lib, missing } from "./lib"; export const x = lib + missing',
    ],
    [
      "changing the named import",
      'import { lib } from "./lib"; export const x = lib',
      'import { missing as lib } from "./lib"; export const x = lib',
    ],
    ["removing a re-export", 'export { lib as x } from "./lib"', 'export { lib as y } from "./lib"'],
  ] as const) {
    test(`${edit} leaves the missing export to the whole build before a generation can serve`, async () => {
      const file = join(root, "x.ts")
      const { whole, next, store, config } = setup()
      await Bun.write(file, before)
      await whole()
      const first = await next()
      await Bun.write(file, after)
      expect(await store.patch([file], join(root, "rejected"))).toBeUndefined()
      const clean = await Bun.build({ ...config(), throw: false })
      expect(clean.success).toBe(false)
      expect(clean.logs.some((log) => log.message.includes("No matching export"))).toBe(true)
      expect((await run(first)).x).toBe("folder")
      await Bun.write(file, before)
      await whole()
      expect((await run(await next())).x).toBe("folder")
    }, 60_000)
  }

  test("an unused ESM export, a default and a name added by the same patch link without a whole build", async () => {
    const file = join(root, "x.ts")
    const lib = join(root, "lib/index.ts")
    const { whole, next, store } = setup()
    const source = 'export const lib = "old", other = "new"; export default "default"'
    await Bun.write(lib, source)
    await Bun.write(file, 'import { lib, other } from "./lib"; export const x = lib')
    await whole()
    const first = await next()
    await Bun.write(file, 'import { lib, other } from "./lib"; export const x = lib + other')
    expect((await run(await next([file]))).x).toBe("oldnew")
    await Bun.write(file, 'import value from "./lib"; export const x = value')
    expect((await run(await next([file]))).x).toBe("default")
    await Bun.write(lib, source + '; export const third = "added"')
    await Bun.write(file, 'import { third as value } from "./lib"; export const x = value')
    expect((await run(await next([file, lib]))).x).toBe("added")
    expect((await run(first)).x).toBe("old")
    await Bun.write(file, 'import { third, absent } from "./lib"; export const x = third + absent')
    expect(await store.patch([file], join(root, "missing"))).toBeUndefined()
  }, 60_000)

  test("a helper that imports can prove its own exports, including an alias that shadows an import", async () => {
    const file = join(root, "x.ts")
    const lib = join(root, "lib/index.ts")
    const { whole, next, config } = setup()
    const source = `import { a } from "../a"
      export const lib = a
      export class Item { value = lib }
      export enum Kind { One = 1 }
      function local(a = "local") { return a }
      export { local as a, a as forwarded }
      export default lib + "!"`
    await Bun.write(lib, source)
    await whole()
    await next()
    await Bun.write(
      file,
      'import value, { lib, Item, Kind, a } from "./lib"; export const x = value + lib + new Item().value + Kind.One + a()',
    )
    const patched = await run(await next([file]))
    expect(patched.x).toBe("a1!a1a11local")
    expect(patched).toEqual(await run((await Bun.build(config())).outputs[0]!.path))
    await Bun.write(lib, source + '; export const extra = lib + "?"')
    await Bun.write(file, 'import { extra } from "./lib"; export const x = extra')
    expect(await run(await next([file, lib]))).toEqual(await run((await Bun.build(config())).outputs[0]!.path))
  }, 60_000)

  for (const [label, name, valid] of [
    ["present", "a", true],
    ["missing", "missing", false],
    ["cyclic", "forwarded", false],
  ] as const) {
    test(`a ${label} forwarded name needs whole-build linking even with a shadowing parameter`, async () => {
      const file = join(root, "x.ts")
      const lib = join(root, "lib/index.ts")
      const { whole, next, store, config } = setup()
      const a = join(root, "a.ts")
      if (label === "cyclic")
        await Bun.write(a, 'export const a = "a1"; import { lib } from "./lib"; export const read = () => lib')
      const helper = (binding: string) => `import { ${binding} as value } from "../a"
        export const lib = (value = "local") => value
        export { value as forwarded }`
      await Bun.write(lib, helper("a"))
      await Bun.write(file, 'import { lib } from "./lib"; export const x = lib()')
      await whole()
      const original = await next()
      await Bun.write(file, 'import { forwarded } from "./lib"; export const x = forwarded')
      await Bun.write(lib, helper(name))
      if (label === "cyclic")
        await Bun.write(
          a,
          'export const a = "a1"; import { forwarded } from "./lib"; export { forwarded }; export const read = () => forwarded',
        )
      expect(
        await store.patch(label === "cyclic" ? [file, lib, a] : [file, lib], join(root, "forward")),
      ).toBeUndefined()
      const clean = await Bun.build({ ...config(), throw: false })
      if (valid) {
        expect(clean.success).toBe(true)
        expect((await run(clean.outputs[0]!.path)).x).toBe("a1")
      } else if (clean.success) {
        // Bun can leave a missing re-export as an unbound name until the bundle runs.
        await expect(run(clean.outputs[0]!.path)).rejects.toThrow("ReferenceError")
      } else expect(clean.logs.length).toBeGreaterThan(0)
      expect((await run(original)).x).toBe("local")
    }, 60_000)
  }

  for (const [label, source, before, after] of [
    ["absent default", "export const lib = 1", "{ lib }", "lib"],
    ["type-only export", "export const lib = 1; export type Other = string", "{ lib }", "{ Other as lib }"],
    ["namespace", "export const lib = 1", "{ lib }", "* as lib"],
    ["star re-export", 'export * from "../a"; export const lib = 1', "{ lib }", "{ a as lib }"],
    ["CommonJS", "module.exports = { lib: 1, other: 2 }", "{ lib }", "{ other as lib }"],
  ] as const) {
    test(`a changed import with an uncertain binding needs the whole build: ${label}`, async () => {
      const file = join(root, "x.ts")
      const { whole, next, store } = setup()
      await Bun.write(join(root, "lib/index.ts"), source)
      await Bun.write(file, `import ${before} from "./lib"; export const x = lib`)
      await whole()
      await next()
      await Bun.write(file, `import ${after} from "./lib"; export const x = lib`)
      expect(await store.patch([file], join(root, "uncertain"))).toBeUndefined()
    }, 60_000)
  }

  test("a changed import from an external module needs the whole build", async () => {
    const file = join(root, "x.ts")
    const { whole, next, store } = setup()
    await Bun.write(file, 'import { join } from "node:path"; export const x = join("a", "b")')
    await whole()
    await next()
    await Bun.write(file, 'import { resolve } from "node:path"; export const x = resolve("a", "b")')
    expect(await store.patch([file], join(root, "external"))).toBeUndefined()
  }, 60_000)

  test("a direct named re-export can switch bindings, but a removed library export needs linking", async () => {
    const file = join(root, "x.ts")
    const lib = join(root, "lib/index.ts")
    const { whole, next, store, config } = setup()
    await Bun.write(file, 'export { lib as x } from "./lib"')
    await Bun.write(lib, 'export const lib = "old", other = "new"')
    await whole()
    await next()
    await Bun.write(file, 'export { other as x } from "./lib"')
    expect((await run(await next([file]))).x).toBe("new")
    await whole()
    expect((await run(await next())).x).toBe("new")
    await Bun.write(file, 'import { other } from "./lib"; export const x = other + "!"')
    await whole()
    await next()
    await Bun.write(lib, 'export const lib = "old"')
    expect(await store.patch([lib], join(root, "removed"))).toBeUndefined()
    const clean = await Bun.build({ ...config(), throw: false })
    expect(clean.success).toBe(false)
    expect(clean.logs.some((log) => log.message.includes('for import "other"'))).toBe(true)
  }, 60_000)

  test("a unit whose import leads to another module after a whole build is built again", async () => {
    const { whole, next } = setup()
    await whole()
    await next()
    await Bun.write(join(root, "lib.ts"), `export const lib = "file"\n`)
    await whole()
    expect((await run(await next())).x).toBe("x1 file")
  }, 60_000)

  test("a generation keeps its units when a later patch writes the store, and its copy serves again once it ends", async () => {
    const { whole, next } = setup()
    await whole()
    const first = await next()
    await Bun.write(join(root, "a.ts"), `export const a = "a2"\n`)
    const second = await next([join(root, "a.ts")])
    expect(dirname(second)).not.toBe(dirname(first))
    expect((await run(first)).a).toBe("a1")
    expect((await run(second)).a).toBe("a2")
    await rm(join(root, "generations"), { recursive: true, force: true })
    await Bun.write(join(root, "a.ts"), `export const a = "a3"\n`)
    const third = await next([join(root, "a.ts")])
    expect([dirname(first), dirname(second)]).toContain(dirname(third))
    expect((await run(third)).a).toBe("a3")
  }, 60_000)

  test("a fill for an older graph writes nothing once a newer graph is taken", async () => {
    const { whole, next, dir, store } = setup()
    const held = hold()
    const inputs = await whole()
    await held.taken()
    await Bun.write(join(root, "x.ts"), `import { lib } from "./lib"\nexport const x = "x2 " + lib\n`)
    store.adopt(inputs)
    held.open()
    const unit = join(dir, unitName(join(root, "x.ts"), `hamur-virtual:${ID}`, "esm"))
    let old = false
    for (const end = Date.now() + 2_000; Date.now() < end && !old; await Bun.sleep(2))
      old = (
        await Bun.file(unit)
          .text()
          .catch(() => "")
      ).includes('"x1 "')
    expect(old).toBe(false)
    expect((await run(await next())).x).toBe("x2 folder")
  }, 60_000)

  test("close() waits for the store write that runs, and a graph taken after it starts none", async () => {
    let asked = 0
    const { whole, dir, store } = setup(async () => void asked++)
    const held = hold()
    const inputs = await whole()
    await held.taken()
    let ended = false
    const closing = store.close().then(() => (ended = true))
    for (let i = 0; i < 10; i++) await Promise.resolve()
    expect(ended).toBe(false)
    held.open()
    await closing
    expect(existsSync(dir)).toBe(false)
    const before = asked
    store.adopt(inputs)
    expect(asked).toBe(before)
    expect(await store.patch([], join(root, "generations", "closed"))).toBeUndefined()
    expect(existsSync(dir)).toBe(false)
  }, 60_000)

  test("a unit that cannot be written leaves the store to fill again, not off", async () => {
    const { whole, next, dir, store } = setup()
    await mkdir(join(dir, unitName(join(root, "a.ts"), `hamur-virtual:${ID}`, "esm")), { recursive: true })
    await whole()
    await Bun.sleep(1_000)
    expect(await store.patch([], join(root, "generations", "blocked"))).toBeUndefined()
    await rm(join(dir, unitName(join(root, "a.ts"), `hamur-virtual:${ID}`, "esm")), { recursive: true })
    await whole()
    expect((await run(await next())).a).toBe("a1")
  }, 60_000)
})
