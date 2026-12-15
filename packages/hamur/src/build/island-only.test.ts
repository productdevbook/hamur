import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { onlyIslandUses } from "../adapter/island-uses.ts"
import type { Adapter } from "../adapter/types.ts"
import { addBuildLogSink, setBuildLogLevel } from "../log/index.ts"
import type { IslandEntry } from "../scan/islands.ts"
import type { HamurContext } from "./context.ts"
import { globState } from "./glob.ts"
import type { ImportGuard } from "./import-guard.ts"
import { islandOnlyStep, noteServerIsland, reportIslandOnly } from "./island-only.ts"
import { islandReferenceServerFile } from "./islands.ts"
import { scriptLoader, type StepContext } from "./transform-chain.ts"

let root = ""
let islands: IslandEntry[] = []
const CHART = "#app/islands/vue/Chart"
const COUNTER = "../islands/Counter"

const island = (name: string, file: string, library?: string): IslandEntry => ({
  name,
  key: `islands/${name}`,
  file: join(root, "app/islands", file),
  ...(library ? { library } : {}),
})

const library = (name: string, syntax: "markup" | "call" | undefined): Adapter =>
  ({
    name,
    ...(syntax
      ? {
          islandUses: (source: string, _file: string, bindings: readonly string[]) =>
            onlyIslandUses(source, { adapter: `@hamur/adapter-${name}`, syntax, bindings }),
        }
      : {}),
  }) as unknown as Adapter

const guard = (): ImportGuard =>
  ({
    islandImport: (specifier: string) =>
      specifier === CHART ? islands[0] : specifier === COUNTER ? islands[2] : undefined,
  }) as unknown as ImportGuard

function context(framework: string, syntax: "markup" | "call" | undefined): HamurContext {
  return {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      buildDir: join(root, ".hamur"),
      outputDir: join(root, ".output"),
      framework,
      layers: [],
      dev: false,
    },
    adapter: library(framework, syntax),
    islandLibraries: [library("vue", undefined)],
    islands,
  } as unknown as HamurContext
}

interface Run {
  code: string | undefined
  /** What `--debug` prints for the islands the file keeps, as the guard sees them kept. */
  debug: string[]
  info: string[]
  hamur: HamurContext
}

/** Runs the step on `source`; the islands in `kept`, by default those whose name the source holds and whose reference it does not import, are then given their server module as the guard would. */
async function run(
  framework: string,
  syntax: "markup" | "call" | undefined,
  source: string,
  file = "app/pages/x.tsx",
  kept?: string[],
): Promise<Run> {
  const hamur = context(framework, syntax)
  const path = join(root, file)
  const step = islandOnlyStep(hamur, guard())
  const ctx = {
    path,
    id: path,
    namespace: "file",
    loader: scriptLoader(path),
    target: "server",
    dev: false,
    rootDir: root,
  }
  const code = (await step.transform(source, ctx as StepContext)) as string | undefined
  for (const entry of islands)
    if (
      kept
        ? kept.includes(entry.name)
        : !code?.includes(JSON.stringify(islandReferenceServerFile(hamur, entry))) &&
          source.includes(entry.name.split("/").at(-1)!)
    )
      noteServerIsland(hamur, entry, path)
  const debug: string[] = []
  const info: string[] = []
  const remove = addBuildLogSink({
    write: (record) => void (record.level === "debug" ? debug : info).push(record.msg),
  })
  const level = setBuildLogLevel("debug")
  try {
    reportIslandOnly(hamur)
  } finally {
    setBuildLogLevel(level)
    remove()
  }
  return { code, debug, info, hamur }
}

const keeps = (line: string) => `island vue/Chart keeps its server code: ${line}`

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-island-only-"))
  islands = [
    island("vue/Chart", "vue/Chart.vue", "vue"),
    island("vue/Map", "vue/Map.vue", "vue"),
    island("Counter", "Counter.tsx"),
  ]
  for (const [file, text] of [
    ["package.json", JSON.stringify({ imports: { "#app/*": "./app/*" } })],
    ["app/islands/vue/Chart.vue", "<template><p>chart</p></template>\n"],
    ["app/islands/vue/Map.vue", "<template><p>map</p></template>\n"],
    ["app/islands/Counter.tsx", "export default function Counter() { return null }\n"],
    ["app/lib/format.ts", "export const format = String\n"],
    ["app/pages/x.tsx", ""],
  ]) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), text!)
  }
})
afterAll(() => rm(root, { recursive: true, force: true }))

const MARKUP = [
  ["react", "markup"],
  ["preact", "markup"],
  ["solid", "markup"],
] as const

for (const [framework] of MARKUP) {
  const adapter = `@hamur/adapter-${framework}`
  const page = (body: string, imports = `import Chart from "${CHART}"`) =>
    `import { Island } from "${adapter}"\n${imports}\n\nexport default function Page() {\n  return (\n    <main>\n${body}\n    </main>\n  )\n}\n`

  describe(`hamur:island-only · ${framework} markup`, () => {
    test('every use with the literal on="only": the import names the island\'s reference module, and no line moves', async () => {
      const source = page(
        `      <Island component={Chart} props={{ points: [1] }} on="only" fallback={<p>Loading</p>} />\n      <Island component={Chart} on={"only"} />\n      <Island component={Chart} on={'only'}></Island>`,
      )
      const { code, debug, info, hamur } = await run(framework, "markup", source)
      const reference = islandReferenceServerFile(hamur, islands[0]!)
      expect(code).toBe(source.replace(`"${CHART}"`, JSON.stringify(reference)))
      expect(code!.split("\n").length).toBe(source.split("\n").length)
      expect(await Bun.file(reference).text()).toContain(
        'export default markIsland(referenceOnly("islands/vue/Chart"), "islands/vue/Chart", "vue");',
      )
      expect(debug).toEqual([])
      expect(info).toEqual([
        "1 of 3 islands render only in the browser: the server bundle holds their keys, not their code (34 B of source)",
      ])
    })

    test("an own-library island imported by its path gets its reference module too", async () => {
      const source = page(`      <Island component={Counter} on="only" />`, `import Counter from "${COUNTER}"`)
      const { code, hamur } = await run(framework, "markup", source)
      expect(code).toContain(JSON.stringify(islandReferenceServerFile(hamur, islands[2]!)))
      expect(await Bun.file(islandReferenceServerFile(hamur, islands[2]!)).text()).toContain(
        'export default markIsland(referenceOnly("islands/Counter"), "islands/Counter");',
      )
    })

    test("another literal on one use keeps the island, with no --debug line: it renders on the server", async () => {
      const { code, debug } = await run(
        framework,
        "markup",
        page(`      <Island component={Chart} on="only" />\n      <Island component={Chart} on="visible" />`),
      )
      expect(code).toBeUndefined()
      expect(debug).toEqual([])
      expect(
        (await run(framework, "markup", page(`      <Island component={Chart} on={{ media: "(width < 40em)" }} />`)))
          .debug,
      ).toEqual([])
      expect((await run(framework, "markup", page(`      <Island component={Chart} />`))).code).toBeUndefined()
    })

    test("an on the build cannot read keeps the island, and --debug names it with its line", async () => {
      const { code, debug } = await run(
        framework,
        "markup",
        page(`      <Island component={Chart} on={cond ? "only" : "load"} />`),
      )
      expect(code).toBeUndefined()
      expect(debug).toEqual([keeps('app/pages/x.tsx uses it with on={cond ? "only" : "load"} at app/pages/x.tsx:7')])
    })

    test("children keep the island, with no --debug line", async () => {
      const { code, debug } = await run(
        framework,
        "markup",
        page(`      <Island component={Chart} on="only">\n        <p>inside</p>\n      </Island>`),
      )
      expect(code).toBeUndefined()
      expect(debug).toEqual([])
    })

    test("a spread on the Island keeps the island", async () => {
      const { code, debug } = await run(
        framework,
        "markup",
        page(`      <Island {...rest} component={Chart} on="only" />`),
      )
      expect(code).toBeUndefined()
      expect(debug).toEqual([keeps("app/pages/x.tsx uses it in an Island with a spread at app/pages/x.tsx:7")])
    })

    for (const [form, text, line] of [
      ["an array", "const all = [Chart]", 3],
      ["an argument", "register(Chart)", 3],
      ["an export", "export { Chart }", 3],
      ["a comment", "// Chart", 3],
      ["a string", 'const name = "Chart"', 3],
    ] as const)
      test(`the binding in ${form} keeps the island`, async () => {
        const source = page(`      <Island component={Chart} on="only" />`, `import Chart from "${CHART}"\n${text}`)
        const { code, debug } = await run(framework, "markup", source)
        expect(code).toBeUndefined()
        expect(debug).toEqual([keeps(`app/pages/x.tsx uses it also as a value at app/pages/x.tsx:${line}`)])
      })

    test("export default of the binding keeps the island", async () => {
      const { code } = await run(framework, "markup", `import Chart from "${CHART}"\nexport default Chart\n`)
      expect(code).toBeUndefined()
    })

    for (const [form, imports] of [
      ["import * as", `import * as Chart from "${CHART}"`],
      ["a side-effect import", `import "${CHART}"`],
      ["a named import beside the default", `import Chart, { meta } from "${CHART}"`],
    ] as const)
      test(`${form} keeps the island`, async () => {
        const { code, debug } = await run(
          framework,
          "markup",
          page(`      <Island component={Chart} on="only" />`, imports),
        )
        expect(code).toBeUndefined()
        expect(debug).toEqual([keeps("app/pages/x.tsx imports it other than by a default import")])
      })

    for (const [form, text] of [
      ["a re-export", `export { default } from "${CHART}"`],
      ["a dynamic import()", `const load = () => import("${CHART}")`],
      ["require", `const Chart = require("${CHART}")`],
    ] as const)
      test(`${form} is left as it is, so the import guard keeps the island`, async () => {
        const { code, debug } = await run(framework, "markup", `${text}\n`)
        expect(code).toBeUndefined()
        expect(debug).toEqual([keeps("app/pages/x.tsx imports it other than by a default import")])
      })

    test("a glob bound to a const whose matches are all islands is marked for the reference modules", async () => {
      const source = page(
        `      <Island component={charts[name]} on="only" />`,
        `const charts = import.meta.glob("../islands/vue/*.vue", { eager: true, import: "default" })`,
      )
      const { code, hamur, debug } = await run(framework, "markup", source)
      expect(code).toBeUndefined()
      expect(globState(hamur).references.size).toBe(1)
      expect(debug).toEqual([])
    })

    test("an exported glob const keeps its islands: another module may render them otherwise", async () => {
      const source = page(
        `      <Island component={charts[name]} on="only" />`,
        `export const charts = import.meta.glob("../islands/vue/*.vue", { eager: true, import: "default" })`,
      )
      const { hamur, debug } = await run(framework, "markup", source, undefined, ["vue/Chart"])
      expect(globState(hamur).references.size).toBe(0)
      expect(debug).toEqual([keeps("app/pages/x.tsx reaches it through import.meta.glob")])
    })

    test('two equal globs, one rendered only with on="only" and one with another directive, keep their islands', async () => {
      const glob = `import.meta.glob("../islands/vue/*.vue", { eager: true, import: "default" })`
      const source = page(
        `      <Island component={charts[name]} on="only" />\n      <Island component={maps[name]} on="load" />`,
        `const charts = ${glob}\nconst maps = ${glob}`,
      )
      const { hamur } = await run(framework, "markup", source)
      expect(globState(hamur).references.size).toBe(0)
    })

    test("a glob read through a helper keeps its islands", async () => {
      const source = page(
        `      <Island component={charts[name]} on="only" />`,
        `const charts = byName(import.meta.glob("../islands/vue/*.vue", { eager: true }))`,
      )
      const { hamur, debug } = await run(framework, "markup", source, undefined, ["vue/Chart"])
      expect(globState(hamur).references.size).toBe(0)
      expect(debug).toEqual([keeps("app/pages/x.tsx reaches it through import.meta.glob")])
    })

    test("a glob with a match that is not an island keeps its islands", async () => {
      const source = page(
        `      <Island component={charts[name]} on="only" />`,
        `const charts = import.meta.glob(["../islands/vue/*.vue", "../lib/*.ts"], { eager: true })`,
      )
      const { hamur } = await run(framework, "markup", source)
      expect(globState(hamur).references.size).toBe(0)
    })

    test("a file under node_modules is not read", () => {
      const step = islandOnlyStep(context(framework, "markup"), guard())
      expect(step.sees(join(root, "node_modules/kit/Page.tsx"), "file", false)).toBe(false)
      expect(step.sees(join(root, "app/pages/x.tsx"), "file", false)).toBe(true)
    })

    test("an adapter without islandUses keeps every island its files import", async () => {
      const { code, debug } = await run(framework, undefined, page(`      <Island component={Chart} on="only" />`))
      expect(code).toBeUndefined()
      expect(debug).toEqual([
        keeps(`app/pages/x.tsx is not read: the ${framework} adapter does not read the uses of islands`),
      ])
    })

    test("an Island imported from another package is not read as one", async () => {
      const source = page(`      <Island component={Chart} on="only" />`).replace(adapter, "./local-island")
      expect((await run(framework, "markup", source)).code).toBeUndefined()
    })
  })
}

test("a file the bundler names through a symlink and the import guard by its real path is one file to --debug", async () => {
  await symlink(join(root, "app"), join(root, "linked"))
  const hamur = context("react", "markup")
  const real = join(root, "app/pages/x.tsx")
  const path = join(root, "linked/pages/x.tsx")
  const source = `import { Island } from "@hamur/adapter-react"\nimport Chart from "${CHART}"\n\nexport default () => <Island component={Chart} on={mode} />\n`
  const ctx = { path, id: path, namespace: "file", loader: "tsx", target: "server", dev: false, rootDir: root }
  expect(await islandOnlyStep(hamur, guard()).transform(source, ctx as StepContext)).toBeUndefined()
  noteServerIsland(hamur, islands[0]!, real)
  const debug: string[] = []
  const remove = addBuildLogSink({ write: (record) => void (record.level === "debug" && debug.push(record.msg)) })
  const level = setBuildLogLevel("debug")
  try {
    reportIslandOnly(hamur)
  } finally {
    setBuildLogLevel(level)
    remove()
  }
  expect(debug).toEqual([keeps("linked/pages/x.tsx uses it with on={mode} at linked/pages/x.tsx:4")])
})

describe("hamur:island-only · html calls", () => {
  const page = (body: string, imports = `import Chart from "${CHART}"`) =>
    `import { island } from "@hamur/adapter-html"\n${imports}\n\nexport default function page() {\n  return \`\n${body}\n\`\n}\n`

  test('every call with on: "only" in an object literal gets the reference module, and no line moves', async () => {
    const source = page(
      `\${island(Chart, { points: [1] }, { on: "only", fallback: "<p>Loading</p>" })}\n\${island(Chart, {}, { "on": 'only' })}`,
    )
    const { code, hamur } = await run("html", "call", source, "app/pages/x.ts")
    expect(code).toBe(source.replace(`"${CHART}"`, JSON.stringify(islandReferenceServerFile(hamur, islands[0]!))))
  })

  test("another literal, or no options, keeps the island with no --debug line", async () => {
    for (const body of [
      '${island(Chart, {}, { on: "visible" })}',
      "${island(Chart, {})}",
      '${island(Chart, {}, { on: { media: "(width < 40em)" } })}',
    ]) {
      const { code, debug } = await run("html", "call", page(body), "app/pages/x.ts")
      expect(code).toBeUndefined()
      expect(debug).toEqual([])
    }
  })

  test("an on the build cannot read, or options that are no object literal, keep the island", async () => {
    const read = await run("html", "call", page("${island(Chart, {}, { on: mode })}"), "app/pages/x.ts")
    expect(read.debug).toEqual([keeps("app/pages/x.ts uses it with on: mode at app/pages/x.ts:6")])
    const options = await run("html", "call", page("${island(Chart, {}, options)}"), "app/pages/x.ts")
    expect(options.debug).toEqual([keeps("app/pages/x.ts uses it with options at app/pages/x.ts:6")])
  })

  test("a spread in the options keeps the island", async () => {
    const { debug } = await run(
      "html",
      "call",
      page('${island(Chart, {}, { ...options, on: "only" })}'),
      "app/pages/x.ts",
    )
    expect(debug).toEqual([keeps("app/pages/x.ts uses it in an Island with a spread at app/pages/x.ts:6")])
  })

  test("the binding as a value or in a string keeps the island", async () => {
    for (const extra of ["const all = [Chart]", 'const name = "Chart"']) {
      const { code } = await run(
        "html",
        "call",
        page('${island(Chart, {}, { on: "only" })}', `import Chart from "${CHART}"\n${extra}`),
        "app/pages/x.ts",
      )
      expect(code).toBeUndefined()
    }
  })

  test("import * as and a side-effect import keep the island", async () => {
    for (const imports of [`import * as Chart from "${CHART}"`, `import "${CHART}"`]) {
      const { code } = await run(
        "html",
        "call",
        page('${island(Chart, {}, { on: "only" })}', imports),
        "app/pages/x.ts",
      )
      expect(code).toBeUndefined()
    }
  })

  test("a glob bound to a const is marked; one through a helper is not", async () => {
    const bound = await run(
      "html",
      "call",
      page(
        '${island(charts["./vue/Chart.vue"], {}, { on: "only" })}',
        `const charts = import.meta.glob("../islands/vue/*.vue", { eager: true, import: "default" })`,
      ),
      "app/pages/x.ts",
    )
    expect(globState(bound.hamur).references.size).toBe(1)
    const helper = await run(
      "html",
      "call",
      page(
        '${island(charts["./vue/Chart.vue"], {}, { on: "only" })}',
        `const charts = byName(import.meta.glob("../islands/vue/*.vue"))`,
      ),
      "app/pages/x.ts",
    )
    expect(globState(helper.hamur).references.size).toBe(0)
  })

  test("an adapter without islandUses keeps the island", async () => {
    const { code } = await run("html", undefined, page('${island(Chart, {}, { on: "only" })}'), "app/pages/x.ts")
    expect(code).toBeUndefined()
  })
})

describe("hamur:island-only · a single-file component", () => {
  const written = `<script lang="ts">\n  import { Island } from "@hamur/adapter-svelte"\n  import Chart from "${CHART}"\n</script>\n\n<Island component={Chart} on="only" />\n`
  const compiled = `import * as $ from "svelte/internal/server"\nimport { Island } from "@hamur/adapter-svelte"\nimport Chart from "${CHART}"\n\nexport default function X($$renderer) {\n  Island($$renderer, { component: Chart, on: "only" })\n}\n`
  const sources: string[] = []
  const svelte = {
    name: "svelte",
    islandUses: (source: string, _file: string, bindings: readonly string[]) => {
      sources.push(source)
      return new Set(source.includes('<Island component={Chart} on="only" />') ? bindings : [])
    },
  } as unknown as Adapter
  const hamur = () => ({ ...context("svelte", undefined), adapter: svelte }) as HamurContext

  test("is read when its library's plugin compiled it, never from disk as a script", () => {
    const step = islandOnlyStep(hamur(), guard())
    expect(step.sees(join(root, "app/pages/x.svelte"), "file", true)).toBe(true)
    expect(step.sees(join(root, "app/pages/x.vue"), "file", true)).toBe(true)
    expect(step.sees(join(root, "app/pages/x.svelte"), "file", false)).toBe(false)
    expect(step.sees(join(root, "node_modules/kit/Page.svelte"), "file", true)).toBe(false)
  })

  test("the adapter reads the file as written, and the import of the compiled code names the reference module", async () => {
    const file = join(root, "app/pages/x.svelte")
    await writeFile(file, written)
    sources.length = 0
    const context = hamur()
    const step = islandOnlyStep(context, guard())
    const ctx = { path: file, id: file, namespace: "file", loader: "js", target: "server", dev: false, rootDir: root }
    const code = (await step.transform(compiled, ctx as StepContext)) as string
    expect(sources).toEqual([written])
    expect(code).toBe(
      compiled.replace(JSON.stringify(CHART), JSON.stringify(islandReferenceServerFile(context, islands[0]!))),
    )
    expect(code.split("\n").length).toBe(compiled.split("\n").length)
  })

  test("a use the adapter does not prove keeps the compiled import", async () => {
    const file = join(root, "app/pages/y.svelte")
    await writeFile(file, written.replace('on="only"', 'on="visible"'))
    const step = islandOnlyStep(hamur(), guard())
    const ctx = { path: file, id: file, namespace: "file", loader: "js", target: "server", dev: false, rootDir: root }
    expect(await step.transform(compiled, ctx as StepContext)).toBeUndefined()
  })

  test("a file a plugin serves that is not on disk keeps its islands, and --debug says it was not read", async () => {
    const file = join(root, "app/pages/virtual.svelte")
    const context = hamur()
    const step = islandOnlyStep(context, guard())
    const ctx = { path: file, id: file, namespace: "file", loader: "js", target: "server", dev: false, rootDir: root }
    expect(await step.transform(compiled, ctx as StepContext)).toBeUndefined()
    noteServerIsland(context, islands[0]!, file)
    const debug: string[] = []
    const remove = addBuildLogSink({ write: (record) => void (record.level === "debug" && debug.push(record.msg)) })
    const level = setBuildLogLevel("debug")
    try {
      reportIslandOnly(context)
    } finally {
      setBuildLogLevel(level)
      remove()
    }
    expect(debug).toEqual([keeps("app/pages/virtual.svelte is not read: a plugin loads it and it is not on disk")])
  })
})
