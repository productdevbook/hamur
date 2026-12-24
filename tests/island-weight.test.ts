import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { basename, join } from "node:path"
import type { WaitingChunks } from "../packages/hamur/src/runtime/chunk-table.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { checkCeiling, type GraphFile, staticGraph } from "./utils/static-graph.ts"

interface Library {
  /** JS gzipped file by file, the document's static graph, of an island page with one counter that starts at load. */
  ceiling: number
  extension: string
  /** An island's file: its imports, its setup and what it shows. */
  island(imports: string, setup: string, state: string): string
  state: [imports: string, setup: string, shown: string]
  page(island: string): string
}

const jsx = (library: string, state: Library["state"], ceiling: number): Library => ({
  ceiling,
  extension: "tsx",
  state,
  island: (imports, setup, shown) =>
    `${imports}\nexport default function One() {\n  ${setup}\n  return <button type="button" onClick={() => add()}>{${shown}}</button>\n}\n`,
  page: (island) =>
    `import { Island } from "@hamur/adapter-${library}"\nimport One from "../islands/${island}.tsx"\nexport const meta = { hydrate: "islands" }\nexport default function Page() {\n  return <Island component={One} />\n}\n`,
})

const LIBRARIES: Record<string, Library> = {
  react: jsx(
    "react",
    ['import { useState } from "react"', "const [n, set] = useState(0); const add = () => set(n + 1)", "n"],
    85_000,
  ),
  preact: jsx(
    "preact",
    ['import { useState } from "preact/hooks"', "const [n, set] = useState(0); const add = () => set(n + 1)", "n"],
    23_500,
  ),
  solid: jsx(
    "solid",
    [
      'import { createSignal } from "solid-js"',
      "const [n, set] = createSignal(0); const add = () => set(n() + 1)",
      "n()",
    ],
    47_500,
  ),
  vue: {
    ceiling: 50_000,
    extension: "vue",
    state: ['import { ref } from "vue"', "const n = ref(0); const add = () => n.value++", "n"],
    island: (imports, setup, shown) =>
      `<script setup lang="ts">\n${imports}\n${setup}\n</script>\n<template><button type="button" @click="add">{{ ${shown} }}</button></template>\n`,
    page: (island) =>
      `<script lang="ts">\nexport const meta = { hydrate: "islands" }\n</script>\n<script setup lang="ts">\nimport { Island } from "@hamur/adapter-vue"\nimport One from "../islands/${island}.vue"\n</script>\n<template><Island :component="One" /></template>\n`,
  },
  svelte: {
    ceiling: 41_500,
    extension: "svelte",
    state: ["", "let n = $state(0); const add = () => n++", "n"],
    island: (imports, setup, shown) =>
      `<script lang="ts">\n${imports}\n${setup}\n</script>\n<button type="button" onclick={add}>{${shown}}</button>\n`,
    page: (island) =>
      `<script module lang="ts">\n  export const meta = { hydrate: "islands" }\n</script>\n<script lang="ts">\n  import { Island } from "@hamur/adapter-svelte"\n  import One from "../islands/${island}.svelte"\n</script>\n<Island component={One} />\n`,
  },
}

/** The modules of its adapter each library's island page loads. */
const ADAPTERS: Record<string, string[]> = {
  react: ["contexts.ts", "hooks/held-app.ts", "island-element.ts", "root.ts", "runtime/island.ts"],
  preact: ["contexts.ts", "island-element.ts", "root-boundary.ts", "root.ts", "runtime/island.ts"],
  solid: ["contexts.ts", "island-state.ts", "runtime/island.ts", "runtime/trusted.ts"],
  vue: [
    "hooks/held-app.ts",
    "island-root.ts",
    "keys.ts",
    "page-level.ts",
    "root.ts",
    "runtime/island-errors.ts",
    "runtime/island.ts",
  ],
  svelte: [
    "IslandRoot.svelte",
    "Slotted.svelte",
    "contexts.ts",
    "effect.svelte.ts",
    "hooks/held-app.ts",
    "hydrating.ts",
    "island-source.ts",
    "runtime/island.ts",
    "store.ts",
  ],
}

/** The modules of the core an island page loads whatever its library is. */
const CORE = [
  "adapter/require-app.ts",
  "adapter/route-state.ts",
  "app/app-context.ts",
  "app/authz-answers.ts",
  "app/client-log.ts",
  "app/error-store.ts",
  "app/island-error.ts",
  "app/island-keys.ts",
  "app/island-link.ts",
  "app/island-navigate.ts",
  "app/island-page.ts",
  "app/island-run.ts",
  "app/island-target.ts",
  "app/page-base.ts",
  "app/partial.ts",
  "app/parts.ts",
  "app/path-href.ts",
  "app/plugins-ran.ts",
  "app/ready.ts",
  "app/server-html.ts",
  "app/state.ts",
  "app/timing.ts",
  "app/trusted.ts",
  "hooks/index.ts",
  "runtime/chunk-table.ts",
  "runtime/island-app.ts",
  "runtime/islands.ts",
  "shared/app-id.ts",
  "shared/deferred.ts",
  "shared/diagnostic-link.ts",
  "shared/link-scheme.ts",
  "shared/page-script.ts",
  "shared/parse.ts",
  "shared/payload-types.ts",
  "shared/reroute-output.ts",
  "shared/strip-base.ts",
]

/** The files of `files` that hold a module of Hamur's, as `app/head.ts` for the core and `adapter-react/root.ts` for an adapter. */
function modulesOf(metafile: Bun.BuildMetafile, files: GraphFile[]): string[] {
  const outputs = new Map(Object.entries(metafile.outputs).map(([path, output]) => [basename(path), output]))
  return files
    .flatMap(({ url }) => Object.keys(outputs.get(basename(url))?.inputs ?? {}))
    .flatMap((input) => {
      const found = /(?:^|\/)(hamur|adapter-[a-z]+)\/src\/(.+)$/.exec(input.replaceAll("\\", "/"))
      if (!found || found[2]!.includes("diagnostics/")) return []
      return found[1] === "hamur" ? found[2]! : `${found[1]}/${found[2]}`
    })
    .toSorted()
}

describe.each(Object.entries(LIBRARIES))("an island page of one %s island", (library, { ceiling, ...source }) => {
  let app: Fixture
  let metafile: Bun.BuildMetafile
  const loaded = async (path: string) => staticGraph(app.root, await app.html(path))

  beforeAll(async () => {
    const adapter = `@hamur/adapter-${library}`
    const [imports, setup, shown] = source.state
    const islands = {
      Weight: source.island(imports, setup, shown),
      WeightHead: source.island(
        `${imports}\nimport { useHead } from "${adapter}"`,
        `${setup}; useHead({ title: "One" })`,
        shown,
      ),
      WeightData: source.island(
        `${imports}\nimport { useAsyncData } from "${adapter}"`,
        `${setup}; useAsyncData("one", async () => 1)`,
        shown,
      ),
      WeightLazy: source.island(
        imports,
        `${setup}; (globalThis as { later?: unknown }).later = () => import("../later.ts")`,
        shown,
      ),
    }
    app = await buildFixture(`islands-${library}`, {
      prepare: async (root) => {
        await Bun.write(join(root, "app/later.ts"), 'export default "later"\n')
        for (const [name, text] of Object.entries(islands)) {
          await Bun.write(join(root, `app/islands/${name}.${source.extension}`), text)
          await Bun.write(join(root, `app/pages/${name.toLowerCase()}.${source.extension}`), source.page(name))
          const waits = source.page(name).replace("<Island ", '<Island on="visible" ')
          await Bun.write(join(root, `app/pages/${name.toLowerCase()}-waits.${source.extension}`), waits)
        }
      },
      config: { hooks: { "build:done": ({ client }) => void (metafile = client.metafile!) } },
    })
  }, 240_000)
  afterAll(() => app?.close())

  test("a counter loads its library, what starts an island and the app's state, and stays under its size", async () => {
    const files = await loaded("/weight")
    checkCeiling("/weight", files, ceiling)
    const modules = modulesOf(metafile, files)
    const own = `adapter-${library}/`
    expect(modules.filter((name) => name.startsWith(own)).map((name) => name.slice(own.length))).toEqual(
      ADAPTERS[library]!,
    )
    const shared = library === "vue" ? ["adapter/instance.ts", ...CORE].toSorted() : CORE
    expect(modules.filter((name) => !name.startsWith(own))).toEqual(shared)
  })

  test("a waiting island has the chunk graph read only for an import() of its own", async () => {
    const waiting = async (path: string) => {
      const payloads = [...(await app.html(path)).matchAll(/<script type="application\/json"[^>]*>(.*?)<\/script>/gs)]
      return payloads.map(([, text]) => JSON.parse(text!) as { waiting?: WaitingChunks }).find((data) => data.waiting)
        ?.waiting
    }
    const counter = await waiting("/weight-waits")
    expect(counter!.keys.length).toBeGreaterThan(0)
    expect(counter!.loads).toBeUndefined()
    expect(Object.keys(counter!.of)).not.toContain("chunk-graph")
    expect((await waiting("/weightlazy-waits"))!.loads).toEqual({ "islands/WeightLazy": ["islands/WeightLazy"] })
  })

  test("a waiting island adds its directive and the one module that preloads its imports", async () => {
    const at = await loaded("/weight")
    const waits = await loaded("/weight-waits")
    const names = new Set(at.map(({ url }) => url))
    const added = waits.filter(({ url }) => !names.has(url))
    expect(modulesOf(metafile, added)).toEqual([
      "app/triggers/arm.ts",
      "app/triggers/visible.ts",
      "runtime/island-visible.ts",
      "runtime/waiting-chunks.ts",
    ])
  })

  test("a hook brings its own part of the app: useHead no async data, useAsyncData no head", async () => {
    const head = modulesOf(metafile, await loaded("/weighthead"))
    expect(head).toContain("app/head.ts")
    expect(head).not.toContain("app/async-data.ts")
    const data = modulesOf(metafile, await loaded("/weightdata"))
    expect(data).toContain("app/async-data.ts")
    expect(data).not.toContain("app/head.ts")
    for (const modules of [head, data]) expect(modules).not.toContain("app/router-api.ts")
  })
})
