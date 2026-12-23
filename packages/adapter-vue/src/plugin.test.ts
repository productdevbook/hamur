import { afterAll, describe, expect, spyOn, test } from "bun:test"
import type { OnLoadArgs, OnLoadCallback, OnLoadResult, PluginBuilder } from "bun"
import { readFileSync } from "node:fs"
import { mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { SourceMap } from "node:module"
import { join } from "node:path"
import { devComponents, ServerComponents } from "hamur/adapter/internal"
import { styleMark } from "hamur/adapter"
import { appModuleId, devOnlyTags, vueFeatureFlags, vuePlugin } from "./plugin.ts"

const dir = await mkdtemp(join(await realpath(tmpdir()), "hamur-vue-plugin-"))
await symlink(join(import.meta.dir, "../node_modules"), join(dir, "node_modules"))
afterAll(() => rm(dir, { recursive: true, force: true }))

async function devClient(
  source: string,
  target: "client" | "server" = "client",
  dev = true,
  hmr = dev,
): Promise<string> {
  const file = join(dir, "page.vue")
  await writeFile(file, source)
  const loads: Array<{ filter: RegExp; callback: OnLoadCallback }> = []
  const build = {
    config: {},
    onLoad: (options: { filter: RegExp }, callback: OnLoadCallback) =>
      void loads.push({ filter: options.filter, callback }),
    onResolve: () => {},
  } as unknown as PluginBuilder
  vuePlugin({ target, dev, hmr, rootDir: dir, buildDir: join(dir, ".hamur") }).setup(build)
  const load = loads.find(({ filter }) => filter.test(file))!
  const result = (await load.callback({ path: file, namespace: "file" } as OnLoadArgs)) as OnLoadResult & {
    contents: string
  }
  return result.contents
}

interface Module {
  __scriptHash: string
  __templateHash: string
  __cssModulesHash: string
  __cssModules: Record<string, Record<string, string>>
  __styleCount: number
  __compileId?: string
  __dependencies(): unknown[]
  __seen?: unknown[]
  __scopeId?: string
  render?: unknown
}

/** Runs the HMR footer of a dev client module as the registered component and returns what its accept callback calls for `next`. */
function acceptWith(contents: string, next: Module, dependencies: unknown[] = []): { calls: string[]; live: Module } {
  const calls: string[] = []
  const live = { ...hashes(contents), __dependencies: () => dependencies }
  register(contents, live, (call) => void calls.push(call))({ default: next })
  return { calls, live }
}

/** Runs the footer of `contents` with `live` as its component; returns its accept callback. `called` gets each call and the component it shows. */
function register(
  contents: string,
  live: Module,
  called: (call: string, shown?: unknown) => void,
): (mod: { default: Module }) => void {
  const footer = contents.slice(contents.indexOf("_sfc_main.__hmrId"), contents.indexOf("export default _sfc_main;"))
  let callback: ((mod: { default: Module }) => void) | undefined
  const runtime = {
    createRecord: () => {},
    rerender: (_: string, render: unknown) => called("rerender", render),
    reload: (_: string, component: unknown) => called("reload", component),
  }
  const hot = { accept: (cb: typeof callback) => void (callback = cb) }
  const location = { reload: () => called("location.reload") }
  new Function("_sfc_main", "hot", "globalThis", "location", footer.replaceAll("import.meta.hot", "hot"))(
    live,
    hot,
    { __VUE_HMR_RUNTIME__: runtime },
    location,
  )
  return callback!
}

const accept = (contents: string, next: Module) => acceptWith(contents, next).calls

const page = (template: string) =>
  `<script setup lang="ts">\nimport { label } from "./format";\n</script>\n\n<template>\n  <p>${template} {{ label }}</p>\n</template>\n`
const field = (contents: string, name: string) => contents.match(new RegExp(`_sfc_main\\.${name} = "([^"]+)"`))?.[1]
const hashes = (contents: string): Module => ({
  __scriptHash: field(contents, "__scriptHash")!,
  __templateHash: field(contents, "__templateHash")!,
  __cssModulesHash: field(contents, "__cssModulesHash")!,
  __cssModules: JSON.parse(contents.match(/_sfc_main\.__cssModules = (.+);/)?.[1] ?? "{}"),
  __styleCount: Number(contents.match(/_sfc_main\.__styleCount = (\d+);/)![1]),
  __dependencies: () => [],
  ...(field(contents, "__scopeId") ? { __scopeId: field(contents, "__scopeId") } : {}),
  ...(field(contents, "__compileId") ? { __compileId: field(contents, "__compileId") } : {}),
})

describe("vuePlugin dev client HMR footer", () => {
  test("hmr false in a dev client build emits no HMR footer", async () => {
    const on = await devClient(page("one"), "client", true, true)
    expect(on).toContain("__VUE_HMR_RUNTIME__")
    const off = await devClient(page("one"), "client", true, false)
    for (const marker of [
      "__hmrId",
      "__scriptHash",
      "__templateHash",
      "__cssModulesHash",
      "__VUE_HMR_RUNTIME__",
      "import.meta.hot",
      "__compileId",
    ])
      expect(off).not.toContain(marker)
  })

  test("a template edit rerenders; a second compile of the same source and a re-run of the same compile call nothing; a script edit reloads", async () => {
    const one = await devClient(page("one"))
    expect(accept(one, hashes(await devClient(page("two"))))).toEqual(["rerender"])
    expect(accept(one, hashes(await devClient(page("one"))))).toEqual([])
    expect(accept(one, hashes(one))).toEqual([])
    const script = await devClient(page("one").replace(`from "./format";`, `from "./format";\nconst extra = 1;`))
    expect(accept(one, hashes(script))).toEqual(["reload"])
  })

  test("successive JS and TS components track only their own imports", async () => {
    for (const lang of ["ts", "js"]) {
      const first = page("one").replace('lang="ts"', `lang="${lang}"`)
      expect(await devClient(first)).toContain('import * as __hamurDep0 from "./format";')
      const second = await devClient(first.replace("./format", "./other"))
      expect(second).toContain('import * as __hamurDep0 from "./other";')
      expect(second).toContain("_sfc_main.__dependencies = () => [__hamurDep0];")
      const empty = await devClient(first.replace('import { label } from "./format";', 'const label = "plain";'))
      expect(empty).toContain("_sfc_main.__dependencies = () => [];")
    }
  })

  test("a module the script imports that ran again in the same update reloads", async () => {
    const one = await devClient(page("one"))
    expect(one).toContain(`import * as __hamurDep0 from "./format";`)
    expect(one).toContain("_sfc_main.__dependencies = () => [__hamurDep0];")
    const next = hashes(await devClient(page("two")))
    let format = {}
    next.__dependencies = () => [format]
    const { calls } = acceptWith(one, next, [format])
    format = {}
    await Bun.sleep(1)
    expect(calls).toEqual(["rerender", "reload"])
    expect(next.__seen![0]).toBe(format)
    const same = acceptWith(one, next, [format])
    await Bun.sleep(1)
    expect(same.calls).toEqual(["rerender"])
  })

  test("an edit that comes before the component was compared after an update of a module it imports is the one shown", async () => {
    const one = await devClient(page("one"))
    const two = await devClient(page("two"))
    const before = {}
    let format = before
    const component = (contents: string): Module => ({ ...hashes(contents), __dependencies: () => [format] })
    const calls: [string, unknown][] = []
    const called = (call: string, shown?: unknown) => void calls.push([call, shown])
    const first = register(one, component(one), called)
    format = {}
    const again = component(one)
    const second = register(one, again, called)
    first({ default: again })
    const edited = { ...component(two), render: "two" }
    register(two, edited, called)
    second({ default: edited })
    await Bun.sleep(5)
    expect(calls.map(([call]) => call)).toEqual(["rerender", "reload"])
    expect(calls[1]![1]).toBe(edited)
  })

  test("a re-run of the same compile keeps the instance, and reloads when a module it imports ran again since the component last ran", async () => {
    const one = await devClient(page("one"))
    const format = {}
    const run = async (before: unknown[], after: unknown[]) => {
      const { calls } = acceptWith(one, { ...hashes(one), __dependencies: () => after }, before)
      await Bun.sleep(1)
      return calls
    }
    expect(await run([format], [format])).toEqual([])
    expect(await run([format], [{}])).toEqual(["reload"])
  })

  test("a package and a virtual module are no dependency, and a # import is its file by a relative path", async () => {
    await writeFile(join(dir, "package.json"), `{ "imports": { "#format": "./format.ts" } }`)
    await writeFile(join(dir, "format.ts"), "export const a = 1")
    const source = page("one").replace(
      `from "./format";`,
      `from "#format";\nimport made from "virtual:made";\nimport { ref } from "vue";`,
    )
    const contents = await devClient(source)
    expect(contents).toMatch(/import \* as __hamurDep0 from "\.\.?\/[^"]*format\.ts";/)
    expect(contents).toContain("_sfc_main.__dependencies = () => [__hamurDep0];")
    expect(hashes(contents).__compileId).toBeUndefined()
  })

  test("a component with an import only another plugin resolves reloads on a re-run of the same compile; one with a virtual module keeps the instance", async () => {
    const alias = (template: string) => page(template).replace(`from "./format";`, `from "@/format";`)
    const aliased = await devClient(alias("one"))
    expect(aliased).toContain("_sfc_main.__dependencies = () => [];")
    expect(hashes(aliased).__compileId).toBeString()
    expect(accept(aliased, hashes(aliased))).toEqual(["reload"])
    expect(accept(aliased, hashes(await devClient(alias("two"))))).toEqual(["rerender"])
    const virtual = await devClient(
      page("one").replace(
        `from "./format";`,
        `from "./format";\nimport made from "virtual:made";\nimport { ref } from "vue";`,
      ),
    )
    expect(hashes(virtual).__compileId).toBeUndefined()
    expect(accept(virtual, hashes(virtual))).toEqual([])
  })
})

describe("the HMR footer and a .vue's own style blocks", () => {
  const moduleSfc = (blocks: string) =>
    `<script setup lang="ts">\nconst n = 1;\n</script>\n\n<template>\n  <p :class="$style.box">{{ n }}</p>\n</template>\n\n<style module>\n${blocks}\n</style>\n`
  const RED = ".box { color: red; }"
  const BLUE = ".box { color: blue; }"
  const ADDED = `${RED}\n.other { color: green; }`

  test("a style-only edit keeps the script and template hashes; the class-map hash changes only when a class is added or removed", async () => {
    const one = hashes(await devClient(moduleSfc(RED)))
    for (const edited of [hashes(await devClient(moduleSfc(BLUE))), hashes(await devClient(moduleSfc(ADDED)))]) {
      expect(edited.__scriptHash).toBe(one.__scriptHash)
      expect(edited.__templateHash).toBe(one.__templateHash)
    }
    expect(hashes(await devClient(moduleSfc(BLUE))).__cssModulesHash).toBe(one.__cssModulesHash)
    expect(hashes(await devClient(moduleSfc(ADDED))).__cssModulesHash).not.toBe(one.__cssModulesHash)
  })

  test("a rule edit calls nothing; an added class rerenders and the registered component reads the new map", async () => {
    const one = await devClient(moduleSfc(RED))
    expect(accept(one, hashes(await devClient(moduleSfc(BLUE))))).toEqual([])
    const next = hashes(await devClient(moduleSfc(ADDED)))
    const { calls, live } = acceptWith(one, next)
    expect(calls).toEqual(["rerender"])
    expect(live.__cssModules.$style!.other).toMatch(/^_other_\w+$/)
    expect(next.__cssModules).toBe(live.__cssModules)
  })

  test("a <style> added or removed loads the document again; a block turned scoped reloads, and turned back calls nothing", async () => {
    const bare = page("one")
    const plain = await devClient(`${bare}\n<style>\np { color: red; }\n</style>\n`)
    const scoped = await devClient(`${bare}\n<style scoped>\np { color: red; }\n</style>\n`)
    expect(accept(await devClient(bare), hashes(plain))).toEqual(["location.reload"])
    expect(accept(plain, hashes(await devClient(bare)))).toEqual(["location.reload"])
    expect(accept(plain, hashes(scoped))).toEqual(["reload"])
    expect(accept(scoped, hashes(plain))).toEqual([])
  })
})

describe("the inline map and the HMR footer", () => {
  const APP = readFileSync(join(import.meta.dir, "../../../tests/fixtures/conformance-vue/app/app.vue"), "utf8")

  test("a template-only edit of a <script setup> component keeps the script hash and rerenders", async () => {
    const before = await devClient(APP)
    const after = await devClient(APP.replace("<p>App root</p>", "<p>App root edited</p>"))
    expect(hashes(after).__scriptHash).toBe(hashes(before).__scriptHash)
    expect(accept(before, hashes(after))).toEqual(["rerender"])
  })

  test("a script edit changes the script hash and reloads", async () => {
    const before = await devClient(APP)
    const after = await devClient(APP.replace("const count = ref(0)", "const count = ref(1)"))
    expect(hashes(after).__scriptHash).not.toBe(hashes(before).__scriptHash)
    expect(accept(before, hashes(after))).toEqual(["reload"])
  })

  test("the map comment is the last line, after the footer", async () => {
    const contents = await devClient(APP)
    expect(contents.lastIndexOf("export default _sfc_main;")).toBeLessThan(
      contents.indexOf("//# sourceMappingURL=data:"),
    )
    expect(contents.trimEnd().split("\n").at(-1)).toStartWith("//# sourceMappingURL=data:")
  })
})

describe("inline source map", () => {
  const SFC = `<script setup lang="ts">
import { ref } from "vue";
const count = ref<number>(0);
function boom() {
  throw new Error("script boom");
}
</script>

<template>
  <h1>vue</h1>
  <p>{{ boom() }}</p>
  <button>{{ count }}</button>
</template>

<style scoped>
h1 { color: red; }
</style>
`
  const PLAIN = `<script>
export default {
  mounted() {
    throw new Error("options boom");
  },
};
</script>

<template>
  <p>{{ $attrs.x }}</p>
</template>
`

  /** The `.vue` line (1-based) that `needle`, on the first output line that has it and is not a function declaration, comes from. */
  function origin(contents: string, needle: string, source: string): number {
    const payload = JSON.parse(
      Buffer.from(
        contents.match(/\/\/# sourceMappingURL=data:application\/json;base64,(\S+)$/)![1]!,
        "base64",
      ).toString(),
    )
    expect(payload.sources).toEqual(["page.vue"])
    expect(payload.sourcesContent).toEqual([source])
    const lines = contents.split("\n")
    const line = lines.findIndex((text) => text.includes(needle) && !text.includes("function "))
    expect(line).toBeGreaterThan(-1)
    return (
      (new SourceMap(payload).findEntry(line, lines[line]!.indexOf(needle)) as { originalLine: number }).originalLine +
      1
    )
  }

  for (const [target, dev] of [
    ["client", true],
    ["server", true],
    ["client", false],
  ] as const)
    test(`the ${target} ${dev ? "dev " : ""}output maps the script and the template back to their lines`, async () => {
      const contents = await devClient(SFC, target, dev)
      expect(origin(contents, 'throw new Error("script boom")', SFC)).toBe(5)
      expect(origin(contents, "boom()", SFC)).toBe(11)
    })

  test("a plain <script> block keeps its lines", async () => {
    const contents = await devClient(PLAIN)
    expect(origin(contents, 'throw new Error("options boom")', PLAIN)).toBe(4)
  })

  test("a template without a script maps to its line", async () => {
    const source = `<template>\n  <h1>vue</h1>\n  <p>{{ boom() }}</p>\n</template>\n`
    const contents = await devClient(source)
    expect(origin(contents, "boom()", source)).toBe(3)
  })
})

test("a production setup returns only the imports the template reads, so one that only server code uses can go", async () => {
  const source = `<script setup>
import { serverOnly } from "hamur/app";
import { db, dbName } from "./db.ts";
import Card from "./card.ts";
const read = serverOnly(() => db.all());
let count = 1;
</script>
<template><Card>{{ dbName }}{{ count }}{{ read }}</Card></template>
`
  for (const target of ["client", "server"] as const) {
    const returned = (await devClient(source, target, false))
      .split("\n")
      .find((line) => line.includes("__returned__ ="))!
    expect(returned.match(/get [\w$]+/g)!.toSorted()).toEqual(["get Card", "get count", "get dbName"])
    expect(
      Object.keys(new Function("dbName", "Card", "read", "count", `${returned}; return __returned__`)()),
    ).toContain("read")
  }
  expect(await devClient(source)).toContain("get db() { return db }")
})

describe("DevOnly in a production build", () => {
  const source = `<script setup lang="ts">\nimport { DevOnly as Dev } from "@hamur/adapter-vue";\n</script>\n\n<template>\n  <Dev>\n    <p>DEVONLY_MARKER_C610</p>\n    <template #fallback><p>dev-fallback</p></template>\n  </Dev>\n</template>\n`

  test("the children go and the fallback slot stays, in the client and the server compile", async () => {
    for (const target of ["client", "server"] as const) {
      const contents = await devClient(source, target, false)
      expect(contents).not.toContain("DEVONLY_MARKER_C610")
      expect(contents).toContain("dev-fallback")
    }
  })

  test("a dev build keeps the children", async () => {
    expect(await devClient(source, "client", true)).toContain("DEVONLY_MARKER_C610")
  })

  test("devOnlyTags reads the local name and its kebab-case spelling, and only for this adapter", () => {
    expect([...devOnlyTags(`import { DevOnly } from "@hamur/adapter-vue";`)]).toEqual(["DevOnly", "dev-only"])
    expect([...devOnlyTags(`import { DevOnly } from "./mine";`)]).toEqual([])
  })
})

describe("style blocks", () => {
  type Load = { filter: RegExp; namespace?: string; callback: OnLoadCallback }
  const SCRIPT = `<script setup lang="ts">\nconst color = "red";\n</script>\n\n<template>\n  <p :class="$style.box">x</p>\n</template>\n`
  const preprocess = async ({ lang, code, file }: { lang: string; code: string; file: string }) => ({
    code: code.replace("$c", "teal"),
    dependencies: [file, lang],
  })

  async function styled(
    source: string,
    options: {
      target?: "client" | "server"
      dev?: boolean
      styleMarks?: true
      plugin?: ReturnType<typeof vuePlugin>
      /** False leaves the component itself unloaded. */
      load?: boolean
      preprocessStyle?: typeof preprocess | undefined
      files?: Record<string, string>
    } = {},
  ) {
    const { target = "client", dev = false, files = {}, styleMarks, load = true } = options
    const file = join(dir, "styled.vue")
    await writeFile(file, source)
    for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text)
    const loads: Load[] = []
    const build = {
      config: {},
      onLoad: (constraints: { filter: RegExp; namespace?: string }, callback: OnLoadCallback) =>
        void loads.push({ ...constraints, callback }),
      onResolve: () => {},
    } as unknown as PluginBuilder
    const preprocessStyle = "preprocessStyle" in options ? options.preprocessStyle : preprocess
    const plugin =
      options.plugin ??
      vuePlugin({
        target,
        dev,
        hmr: false,
        rootDir: dir,
        buildDir: join(dir, ".hamur"),
        ...(styleMarks ? { styleMarks } : {}),
        ...(preprocessStyle ? { preprocessStyle } : {}),
      })
    plugin.setup(build)
    const component = loads.find(({ filter, namespace }) => namespace === "file" && filter.test(file))!
    const output = load
      ? ((await component.callback({ path: file, namespace: "file" } as OnLoadArgs)) as {
          contents: string
          errors?: unknown[]
        })
      : { contents: "" }
    const sheets = loads.find(({ namespace }) => namespace === "hamur-vue-style")!
    const sheet = async (index: number) =>
      (
        (await sheets.callback({ path: `${file}.${index}.css`, namespace: "hamur-vue-style" } as OnLoadArgs)) as {
          contents: string
        }
      ).contents
    return { contents: output.contents, output, sheet }
  }

  test("dev server rebuilds match fresh compiles across source, scope, style and imported type edits", async () => {
    const cache = new ServerComponents()
    const lookup = spyOn(cache, "lookup")
    const ctx = { target: "server" as const, dev: true, hmr: true, rootDir: dir, buildDir: join(dir, ".hamur") }
    const compare = async (source: string, rootDir = dir, files = {}) => {
      const shared = { ...ctx, rootDir, [devComponents]: cache }
      const fresh = await styled(source, { plugin: vuePlugin({ ...ctx, rootDir }), files })
      for (let i = 0; i < 2; i++) {
        const result = await styled(source, { plugin: vuePlugin(shared), files })
        expect(result.output).toEqual(fresh.output)
      }
      return fresh.contents
    }
    const source = "<template><p>first</p></template><style scoped>p{color:red}</style>"
    const first = await compare(source)
    expect(lookup.mock.results.at(-1)).toMatchObject({ value: { output: { contents: first } } })
    expect(await compare(source, join(dir, "outside"))).not.toBe(first)
    expect(await compare(source.replace("red", "blue"))).not.toBe(first)
    expect(await compare(source.replace("first", "second"))).toContain("second")
    const props = `<script setup lang="ts">import type { Props } from "./props"
defineProps<Props>()</script><template><p /></template>`
    for (const field of ["beforeEdit", "afterEdit"]) {
      expect(await compare(props, dir, { "props.ts": `export interface Props { ${field}: string }` })).toContain(field)
    }
  })

  test("a dev server rebuild repeats Vue compiler warnings and never serves a failed compile", async () => {
    const cache = new ServerComponents()
    const ctx = {
      target: "server" as const,
      dev: true,
      hmr: true,
      rootDir: dir,
      buildDir: join(dir, ".hamur"),
      [devComponents]: cache,
    }
    const render = async (source: string) => (await styled(source, { plugin: vuePlugin(ctx) })).contents
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const source = `<script setup lang="ts">const { label } = withDefaults(defineProps<{label?: string}>(), { label: "ok" })</script><template><p>{{ label }}</p></template>`
      const first = await render(source)
      expect(await render(source)).toBe(first)
      expect(warn.mock.calls.filter((args) => args.join(" ").includes("withDefaults() is unnecessary"))).toHaveLength(2)
    } finally {
      warn.mockRestore()
    }
    const broken = "<template><p></template>"
    const failure = (await styled(broken, { target: "server", dev: true })).output
    expect(failure.errors).toHaveLength(1)
    for (let i = 0; i < 2; i++) expect((await styled(broken, { plugin: vuePlugin(ctx) })).output).toEqual(failure)
    expect(await render("<template><p>fixed</p></template>")).toContain("fixed")
  })

  test("trim recompiles an unchanged component after its imported props change", async () => {
    const plugin = vuePlugin({ target: "server", dev: false, hmr: false, rootDir: dir, buildDir: join(dir, ".hamur") })
    const source = `<script setup lang="ts">
import type { Imported } from "./props"
defineProps<Imported>()
</script><template><p /></template>`
    const render = async (name: string) =>
      (await styled(source, { plugin, files: { "props.ts": `export interface Imported { ${name}: string }` } }))
        .contents
    expect(await render("beforeEdit")).toContain("beforeEdit")
    const updated = await render("afterEdit")
    expect(updated).toContain("afterEdit")
    expect(updated).not.toContain("beforeEdit")
  })

  test("a second server pass reads edits and compiles style modules with their current inputs", async () => {
    const ctx = { target: "server" as const, dev: false, hmr: false, rootDir: dir, buildDir: join(dir, ".hamur") }
    const options = { plugin: vuePlugin(ctx) }
    const source = "<template><p>first</p></template>"
    const first = await styled(source, options)
    expect((await styled(source, options)).contents).toBe(first.contents)
    expect((await styled(source.replace("first", "second"), options)).contents).toContain("second")

    const styledSource = SCRIPT + '<style lang="scss" module>.box { color: $c; }</style>'
    let calls = 0
    const preprocessStyle: typeof preprocess = (input) => {
      calls++
      return preprocess(input)
    }
    const plugin = vuePlugin({ ...ctx, preprocessStyle })
    await styled(styledSource, { plugin })
    await styled(styledSource, { plugin })
    expect(calls).toBe(2)
  })

  const modulesOf = (contents: string): Record<string, Record<string, string>> =>
    JSON.parse(contents.match(/_sfc_main\.__cssModules = (.+);/)![1]!)

  test('<style module> and <style module="m"> write the class maps into the client and the server module, and the client CSS uses the same names', async () => {
    const source = `${SCRIPT}\n<style module>\n.box { color: red; }\n</style>\n<style module="m">\n.tag { color: blue; }\n</style>\n`
    const client = await styled(source)
    const server = await styled(source, { target: "server" })
    const maps = modulesOf(client.contents)
    expect(Object.keys(maps)).toEqual(["$style", "m"])
    expect(maps.$style!.box).toMatch(/^_box_\w+$/)
    expect(maps.m!.tag).toMatch(/^_tag_\w+$/)
    expect(modulesOf(server.contents)).toEqual(maps)
    expect(server.contents).not.toContain("hamur-vue-style")
    expect(await client.sheet(0)).toContain(`.${maps.$style!.box}`)
    expect(await client.sheet(1)).toContain(`.${maps.m!.tag}`)
  })

  test("<style src> resolves from the SFC's directory and takes its lang from the extension", async () => {
    const source = `${SCRIPT}\n<style src="./sheet.scss" scoped></style>\n`
    const { sheet } = await styled(source, { files: { "sheet.scss": ".a { color: $c; }\n" } })
    const css = await sheet(0)
    expect(css).toContain("color: teal")
    expect(css).toMatch(/\.a\[data-v-\w+\]/)
  })

  test("the file of a <style src> is read again on every load", async () => {
    const { sheet } = await styled(`${SCRIPT}\n<style src="./plain.css"></style>\n`, {
      dev: true,
      files: { "plain.css": ".a { color: red; }\n" },
    })
    expect(await sheet(0)).toContain("color: red")
    await writeFile(join(dir, "plain.css"), ".a { color: green; }\n")
    expect(await sheet(0)).toContain("color: green")
  })

  test('lang="scss" goes through preprocessStyle, then scoped and v-bind() apply to its CSS', async () => {
    const seen: string[] = []
    const source = `${SCRIPT}\n<style lang="scss" scoped>\n.a { color: v-bind(color); background: $c; }\n</style>\n`
    const { sheet } = await styled(source, {
      preprocessStyle: async (input) => (seen.push(`${input.lang} ${input.file}`), preprocess(input)),
      dev: true,
    })
    const css = await sheet(0)
    expect(seen).toEqual([`scss ${join(dir, "styled.vue")}`])
    expect(css).toMatch(/\.a\[data-v-\w+\]/)
    expect(css).toContain("background: teal")
    expect(css).toMatch(/color: var\(--\w+-color\)/)
  })

  test("a scoped <style> with v-bind() and no lang compiles as before in dev, and hashes the variable in production", async () => {
    const source = `${SCRIPT}\n<style scoped>\n.a { color: v-bind(color); }\n</style>\n`
    expect(await (await styled(source, { preprocessStyle: undefined, dev: true })).sheet(0)).toMatch(
      /color: var\(--\w+-color\)/,
    )
    const production = await (await styled(source, { preprocessStyle: undefined, dev: false })).sheet(0)
    expect(production).toMatch(/color: var\(--\w+\)/)
    expect(production).not.toContain("-color)")
  })

  test("in dev a style module parses the .vue from disk, so an edit shows without the .vue's onLoad running again; an index past the last block is empty", async () => {
    const source = `${SCRIPT}\n<style>\n.a { color: red; }\n</style>\n`
    const { sheet } = await styled(source, { preprocessStyle: undefined, dev: true })
    expect(await sheet(0)).toContain("color: red")
    expect(await sheet(1)).toBe("")
    await writeFile(join(dir, "styled.vue"), source.replace("color: red", "color: blue"))
    expect(await sheet(0)).toContain("color: blue")
    await writeFile(join(dir, "styled.vue"), SCRIPT)
    expect(await sheet(0)).toBe("")
  })

  test("in dev a scoped block read from disk carries the component's scope id, and a module block the names of its class map", async () => {
    const scoped = await styled(`${SCRIPT}\n<style scoped>\n.a { color: red; }\n</style>\n`, {
      preprocessStyle: undefined,
      dev: true,
    })
    const scopeId = scoped.contents.match(/_sfc_main\.__scopeId = "([^"]+)"/)![1]!
    expect(await scoped.sheet(0)).toContain(`.a[${scopeId}]`)
    const cssModule = await styled(`${SCRIPT}\n<style module>\n.box { color: red; }\n</style>\n`, {
      preprocessStyle: undefined,
      dev: true,
    })
    expect(await cssModule.sheet(0)).toContain(`.${modulesOf(cssModule.contents).$style!.box}`)
  })

  test("with styleMarks the server module imports each block by its style id, which loads a mark, and keeps the class maps", async () => {
    const source = `${SCRIPT}\n<style scoped>\n.a { color: red; }\n</style>\n<style module>\n.box { color: red; }\n</style>\n`
    const client = await styled(source)
    const server = await styled(source, { target: "server", styleMarks: true })
    const idsOf = (text: string) =>
      [...text.matchAll(/^import ("hamur-vue-style:(?:[^"\\]|\\.)*");$/gm)].map(
        (match) => JSON.parse(match[1]!) as string,
      )
    const ids = idsOf(server.contents)
    const file = join(dir, "styled.vue")
    expect(ids.toSorted()).toEqual([`hamur-vue-style:${file}.0.css`, `hamur-vue-style:${file}.1.css`])
    expect(ids).toEqual(idsOf(client.contents))
    expect(modulesOf(server.contents)).toEqual(modulesOf(client.contents))
    expect(await server.sheet(0)).toBe(styleMark(`hamur-vue-style:${file}.0.css`))
  })

  test("in a build a style id whose component was not loaded compiles the block from the file", async () => {
    const source = `${SCRIPT}\n<style scoped>\n.a { color: red; }\n</style>\n<style module>\n.box { color: red; }\n</style>\n`
    const loaded = await styled(source)
    const alone = await styled(source, { load: false })
    expect(alone.contents).toBe("")
    for (const index of [0, 1]) expect(await alone.sheet(index)).toBe(await loaded.sheet(index))
  })

  test('lang="postcss" is CSS', async () => {
    const { sheet } = await styled(`${SCRIPT}\n<style lang="postcss">\n.a { color: red; }\n</style>\n`, {
      preprocessStyle: undefined,
    })
    expect(await sheet(0)).toContain("color: red")
  })

  test("any other lang fails with the supported list, in the client and the server build", async () => {
    for (const target of ["client", "server"] as const) {
      await expect(styled(`${SCRIPT}\n<style lang="foo">\n.a {}\n</style>\n`, { target })).rejects.toThrow(
        '<style lang="foo"> is not supported (css, postcss, scss, sass, less, styl, stylus)',
      )
    }
  })

  test("a preprocessed lang without the @hamur/css module fails naming the compiler to install", async () => {
    for (const [lang, compiler] of [
      ["scss", "sass"],
      ["sass", "sass"],
      ["less", "less"],
      ["styl", "stylus"],
      ["stylus", "stylus"],
    ] as const) {
      await expect(
        styled(`${SCRIPT}\n<style lang="${lang}">\n.a {}\n</style>\n`, { preprocessStyle: undefined }),
      ).rejects.toThrow(
        `<style lang="${lang}"> needs the @hamur/css module: install @hamur/css and ${compiler} and add css() to use in hamur.config.ts`,
      )
    }
  })
})

describe("the source locator", () => {
  const page = `<script setup lang="ts">\nconst n = 1;\n</script>\n\n<template>\n  <main>\n    <h1>{{ n }}</h1>\n  </main>\n</template>\n`

  test("dev gives the template's root element its file, line and column on the server and the client alike", async () => {
    for (const target of ["client", "server"] as const) {
      const contents = await devClient(page, target)
      expect(contents).toContain("data-hamur-src")
      expect(contents).toContain("page.vue:6:3")
    }
  })

  test("a build adds no attribute", async () => {
    for (const target of ["client", "server"] as const)
      expect(await devClient(page, target, false)).not.toContain("data-hamur-src")
  })

  test("two roots, a component root and a text root are left alone", async () => {
    const script = `<script setup lang="ts">\nimport Child from "./Child.vue";\n</script>\n\n`
    for (const template of ["<h1>a</h1>\n  <p>b</p>", "<Child />", "hello"])
      expect(await devClient(`${script}<template>\n  ${template}\n</template>\n`)).not.toContain("data-hamur-src")
  })
})

describe("the devtools flag", () => {
  const define = (dev: boolean) => {
    const config: { define?: Record<string, string> } = {}
    vuePlugin({ target: "client", dev, hmr: dev, rootDir: dir, buildDir: join(dir, ".hamur") }).setup({
      config,
      onLoad: () => {},
      onResolve: () => {},
    } as unknown as PluginBuilder)
    return config.define!
  }

  test("__VUE_PROD_DEVTOOLS__ is true in hamur dev and false in a build", async () => {
    expect(define(true).__VUE_PROD_DEVTOOLS__).toBe("true")
    expect(define(false).__VUE_PROD_DEVTOOLS__).toBe("false")
    const step = vueFeatureFlags()
    const code = (await step.transform("if (__VUE_PROD_DEVTOOLS__) {}", {
      id: "/node_modules/vue/dist/vue.runtime.esm-bundler.js",
      loader: "js",
      target: "client",
      dev: true,
    })) as string
    expect(code).toBe("if (true) {}")
  })
})

test("appModuleId writes a Windows app file with / and names no module of a package, the build dir or another Windows drive", () => {
  const root = "C:\\Temp\\hamur-app-x\\app"
  const appModule = appModuleId(root, `${root}\\.hamur`)
  expect(appModule(`${root}\\components\\Z20.vue`)).toBe("components/Z20.vue")
  expect(appModule(`${root}\\node_modules\\vue\\index.mjs`)).toBeUndefined()
  expect(appModule(`${root}\\.hamur\\dev\\virtual\\x.vue`)).toBeUndefined()
  expect(appModule("D:\\a\\hamur\\hamur\\packages\\adapter-vue\\src\\index.ts")).toBeUndefined()
  expect(appModule("D:\\a\\hamur\\hamur\\node_modules\\.bun\\vue@3.5.44\\node_modules\\vue\\index.mjs")).toBeUndefined()
})
