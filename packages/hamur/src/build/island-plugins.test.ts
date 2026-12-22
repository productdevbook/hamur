import { afterEach, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, basename } from "node:path"
import type { Adapter, AdapterBuildContext } from "../adapter/types.ts"
import type { HamurContext } from "./context.ts"
import {
  adapterRoots,
  fileLibraries,
  islandJsxSteps,
  libraryPlugins,
  reactCompilerOptOutStep,
  withJsxImportSource,
} from "./island-plugins.ts"
import { runChain, withChain } from "./transform-chain.ts"
import { link } from "../../../../tests/utils/links.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

type Load = (args: { path: string; namespace: string; loader: string; defer: () => Promise<void> }) => unknown
type Resolve = (args: { path: string; importer: string; namespace: string }) => unknown

const adapter = (name: string, extra: Partial<Adapter> = {}): Adapter =>
  ({ name, extensions: [".tsx", ".jsx"], clientEntry: "", serverEntry: "", peers: [], ...extra }) as Adapter

async function root(): Promise<string> {
  const rootDir = realpathSync(await mkdtemp(join(tmpdir(), "hamur-island-plugins-")))
  dirs.push(rootDir)
  await Bun.write(join(rootDir, "package.json"), JSON.stringify({ name: "app", dependencies: { react: "*" } }))
  return rootDir
}

function context(rootDir: string, framework: Adapter, listed: Adapter[], layers: string[] = []): HamurContext {
  return {
    options: {
      rootDir,
      srcDir: join(rootDir, "app"),
      framework: framework.name,
      layers: layers.map((layer) => ({ rootDir: layer, srcDir: join(layer, "app") })),
    },
    adapter: framework,
    islandLibraries: listed,
  } as unknown as HamurContext
}

async function pkg(dir: string, json: object, files: Record<string, string> = {}) {
  await Bun.write(join(dir, "package.json"), JSON.stringify(json))
  for (const [file, text] of Object.entries(files)) await Bun.write(join(dir, file), text)
}

test("the library of a file: its library folder, a layer's folder, a package's deps, else the framework's", async () => {
  const rootDir = await root()
  const layer = join(rootDir, "layers/base")
  await pkg(layer, { name: "base" })
  await pkg(join(rootDir, "node_modules/@acme/solid-tags"), {
    name: "@acme/solid-tags",
    peerDependencies: { "solid-js": "*" },
  })
  await pkg(join(rootDir, "node_modules/@acme/plain"), { name: "@acme/plain" })
  await pkg(join(rootDir, "node_modules/@acme/kit"), {
    name: "@acme/kit",
    dependencies: { react: "*", "solid-js": "*" },
  })
  const linked = join(rootDir, "..", `${basename(rootDir)}-solid-kit`)
  dirs.push(linked)
  await pkg(linked, { name: "@acme/solid-kit", dependencies: { "solid-js": "*" } }, { "src/Button.tsx": "" })
  await mkdir(join(rootDir, "node_modules/@acme"), { recursive: true })
  await link(linked, join(rootDir, "node_modules/@acme/solid-kit"))
  const hamur = context(
    rootDir,
    adapter("react"),
    [adapter("vue", { extensions: [".vue"] }), adapter("solid")],
    [layer],
  )
  const libraries = fileLibraries(hamur)
  const of = (path: string) => libraries.of(join(rootDir, path))
  expect(of("app/islands/vue/Accordion.vue")).toBe("vue")
  expect(of("app/islands/solid/Accordion.tsx")).toBe("solid")
  expect(of("app/islands/solid/_format.ts")).toBe("solid")
  expect(of("layers/base/app/islands/solid/Badge.tsx")).toBe("solid")
  expect(of("app/islands/Counter.tsx")).toBe("react")
  expect(of("app/pages/index.tsx")).toBe("react")
  expect(of("app/lib/store.ts")).toBe("react")
  expect(of("layers/base/app/pages/about.tsx")).toBe("react")
  expect(of("node_modules/@acme/solid-tags/src/Tag.tsx")).toBe("solid")
  expect(of("node_modules/@acme/solid-tags/dist/index.js")).toBeUndefined()
  expect(of("node_modules/@acme/plain/Card.tsx")).toBe("react")
  expect(of("node_modules/@acme/plain/Card.vue")).toBe("vue")
  expect(libraries.of(join(linked, "src/Button.tsx"))).toBe("solid")
  expect(() => of("node_modules/@acme/kit/src/Button.tsx")).toThrow(
    "HAMUR_E1357 node_modules/@acme/kit/src/Button.tsx: @acme/kit depends on react and solid-js, so Hamur cannot tell which library compiles its .tsx files",
  )
  expect(libraries.sees("react", join(rootDir, "app/islands/solid/Accordion.tsx"), "file")).toBe(false)
  expect(libraries.sees("solid", join(rootDir, "app/pages/index.tsx"), "file")).toBe(false)
  expect(libraries.sees("react", join(rootDir, "node_modules/@acme/solid-tags/dist/index.js"), "file")).toBe(true)
  expect(libraries.sees("solid", join(rootDir, "node_modules/@acme/solid-tags/dist/index.js"), "file")).toBe(false)
  expect(libraries.sees("vue", "vue-style:a.css", "vue-style")).toBe(true)
})

test("a package's .tsx file in a folder named after a library in use is that library's, the nearest folder first", async () => {
  const rootDir = await root()
  const modules = join(rootDir, "node_modules")
  await pkg(join(modules, "@acme/ui"), {
    name: "@acme/ui",
    peerDependencies: { react: "*", "solid-js": "*" },
  })
  await pkg(join(modules, "@acme/registry"), { name: "@acme/registry", dependencies: { "@acme/ui-solid": "*" } })
  await pkg(join(modules, "@acme/solid-only"), { name: "@acme/solid-only", dependencies: { "solid-js": "*" } })
  const hamur = context(rootDir, adapter("react"), [adapter("solid")])
  const libraries = fileLibraries(hamur)
  const of = (path: string) => libraries.of(join(modules, path))
  expect(of("@acme/ui/react/Button.tsx")).toBe("react")
  expect(of("@acme/ui/solid/Button.tsx")).toBe("solid")
  expect(of("@acme/ui/src/solid/parts/Icon.jsx")).toBe("solid")
  expect(of("@acme/ui/solid/examples/react/Demo.tsx")).toBe("react")
  expect(of("@acme/ui/solid/styles.ts")).toBeUndefined()
  expect(of("@acme/registry/solid/Button.tsx")).toBe("solid")
  expect(of("@acme/registry/react/Button.tsx")).toBe("react")
  expect(of("@acme/registry/Card.tsx")).toBe("react")
  expect(of("@acme/solid-only/react/Bridge.tsx")).toBe("react")
  expect(libraries.sees("react", join(modules, "@acme/ui/solid/Button.tsx"), "file")).toBe(false)
  expect(libraries.sees("solid", join(modules, "@acme/ui/solid/Button.tsx"), "file")).toBe(true)
  expect(libraries.sees("solid", join(modules, "@acme/ui/react/Button.tsx"), "file")).toBe(false)
  expect(() => of("@acme/ui/preact/Button.tsx")).toThrow(
    "HAMUR_E1357 node_modules/@acme/ui/preact/Button.tsx: @acme/ui depends on react and solid-js, so Hamur cannot tell which library compiles its .tsx files",
  )
  expect(() => of("@acme/ui/Button.tsx")).toThrow("HAMUR_E1357")
})

test("an adapter's package and its library's packages are that library's, so an island library's plugins see them", async () => {
  const rootDir = await root()
  const modules = join(rootDir, "node_modules")
  await pkg(join(modules, "@hamur/adapter-svelte"), {
    name: "@hamur/adapter-svelte",
    peerDependencies: { svelte: "*" },
  })
  await pkg(join(modules, "@hamur/adapter-react"), { name: "@hamur/adapter-react", peerDependencies: { react: "*" } })
  await pkg(join(modules, "@hamur/adapter-solid"), {
    name: "@hamur/adapter-solid",
    peerDependencies: { "solid-js": "*" },
  })
  await pkg(join(modules, "svelte"), { name: "svelte" })
  await pkg(join(modules, "vue"), { name: "vue" })
  await pkg(join(modules, "@vue/runtime-core"), { name: "@vue/runtime-core" })
  await pkg(join(modules, "@acme/plain"), { name: "@acme/plain" })
  const hamur = context(rootDir, adapter("react"), [
    adapter("svelte", { extensions: [".svelte"] }),
    adapter("vue", { extensions: [".vue"] }),
  ])
  const libraries = fileLibraries(hamur)
  const of = (path: string) => libraries.of(join(modules, path))
  expect(of("@hamur/adapter-svelte/src/blocker.svelte.ts")).toBe("svelte")
  expect(of("@hamur/adapter-svelte/src/index.ts")).toBe("svelte")
  expect(of("svelte/src/internal/client/index.js")).toBe("svelte")
  expect(of("vue/dist/vue.runtime.esm-bundler.js")).toBe("vue")
  expect(of("@vue/runtime-core/dist/runtime-core.esm-bundler.js")).toBe("vue")
  expect(of("@hamur/adapter-react/src/index.ts")).toBe("react")
  expect(of("@hamur/adapter-solid/src/index.ts")).toBeUndefined()
  expect(of("@acme/plain/index.js")).toBeUndefined()
  expect(of("@acme/plain/internals/primitive.svelte.ts")).toBe("svelte")
  expect(of("@acme/plain/internals/primitive.svelte.js")).toBe("svelte")
  expect(of("@acme/plain/internals/primitive.ts")).toBeUndefined()
  expect(libraries.sees("svelte", join(modules, "@acme/plain/internals/primitive.svelte.ts"), "file")).toBe(true)
  expect(libraries.sees("react", join(modules, "@acme/plain/internals/primitive.svelte.ts"), "file")).toBe(false)
  expect(libraries.sees("svelte", join(modules, "@hamur/adapter-svelte/src/blocker.svelte.ts"), "file")).toBe(true)
  expect(libraries.sees("react", join(modules, "@hamur/adapter-svelte/src/blocker.svelte.ts"), "file")).toBe(false)
  expect(libraries.sees("vue", join(modules, "vue/dist/vue.runtime.esm-bundler.js"), "file")).toBe(true)
})

test("roots and excluded: the framework's srcDirs but the library folders, an island library its folders", async () => {
  const rootDir = await root()
  const layer = join(rootDir, "layers/base")
  const hamur = context(rootDir, adapter("react"), [adapter("solid")], [layer])
  expect(adapterRoots(hamur, "react")).toEqual({
    roots: [join(rootDir, "app"), join(layer, "app")],
    excluded: [join(rootDir, "app/islands/solid"), join(layer, "app/islands/solid")],
  })
  expect(adapterRoots(hamur, "solid")).toEqual({
    roots: [join(rootDir, "app/islands/solid"), join(layer, "app/islands/solid")],
    excluded: [],
  })
})

async function loaded(hamur: HamurContext) {
  const loads: Array<{ constraints: { filter: RegExp }; callback: Load; plugin: string }> = []
  const resolves: Array<{ constraints: { filter: RegExp }; callback: Resolve; plugin: string }> = []
  const contexts: AdapterBuildContext[] = []
  for (const plugin of libraryPlugins(hamur, (owner) => {
    const ctx = { target: "client", dev: false, hmr: false, rootDir: "", buildDir: "", name: owner.name } as never
    contexts.push(ctx)
    return ctx
  })) {
    const builder = {
      onLoad: (constraints: { filter: RegExp }, callback: Load) =>
        void loads.push({ constraints, callback, plugin: plugin.name }),
      onResolve: (constraints: { filter: RegExp }, callback: Resolve) =>
        void resolves.push({ constraints, callback, plugin: plugin.name }),
      config: {},
    }
    await plugin.setup(builder as never)
  }
  const load = async (path: string, namespace = "file") => {
    const ran: string[] = []
    for (const { constraints, callback, plugin } of loads) {
      if (!constraints.filter.test(path)) continue
      if (await callback({ path, namespace, loader: "tsx", defer: async () => {} })) ran.push(plugin)
    }
    return ran
  }
  return { load, resolves, contexts }
}

const compiler = (name: string, filter = /\.tsx$/): Bun.BunPlugin => ({
  name,
  setup: (build) => void build.onLoad({ filter }, () => ({ contents: "export {};", loader: "js" })),
})

test("react's plugins never see app/islands/solid/, and solid's never see app/pages/", async () => {
  const rootDir = await root()
  const hamur = context(rootDir, adapter("react", { plugins: () => [compiler("react")] }), [
    adapter("solid", { plugins: () => [compiler("solid")] }),
  ])
  const { load } = await loaded(hamur)
  expect(await load(join(rootDir, "app/pages/index.tsx"))).toEqual(["react"])
  expect(await load(join(rootDir, "app/components/Card.tsx"))).toEqual(["react"])
  expect(await load(join(rootDir, "app/islands/Counter.tsx"))).toEqual(["react"])
  expect(await load(join(rootDir, "app/islands/solid/Counter.tsx"))).toEqual(["solid"])
})

test("a module a plugin made in its own namespace is never refused", async () => {
  const rootDir = await root()
  const hamur = context(rootDir, adapter("react"), [
    adapter("vue", {
      plugins: () => [
        {
          name: "vue",
          setup: (build) =>
            void build.onLoad({ filter: /.*/, namespace: "vue-style" }, () => ({ contents: "a{}", loader: "css" })),
        },
      ],
    }),
  ])
  const { load } = await loaded(hamur)
  expect(await load("vue-style:a.css", "vue-style")).toEqual(["vue"])
})

test("onResolve runs for an importer of the library and not for a page", async () => {
  const rootDir = await root()
  const hamur = context(rootDir, adapter("react"), [
    adapter("vue", {
      plugins: () => [
        { name: "vue", setup: (build) => void build.onResolve({ filter: /^vue$/ }, () => ({ path: "/runtime.js" })) },
      ],
    }),
  ])
  const resolve = (await loaded(hamur)).resolves[0]!.callback
  expect(resolve({ path: "vue", importer: join(rootDir, "app/islands/vue/Counter.vue"), namespace: "file" })).toEqual({
    path: "/runtime.js",
  })
  expect(resolve({ path: "vue", importer: join(rootDir, "app/pages/index.tsx"), namespace: "file" })).toBeUndefined()
})

test("onResolve runs for an import of a virtual module in the framework's plugins only", async () => {
  const rootDir = await root()
  const plugins = (path: string) => () => [
    { name: path, setup: (build: Bun.PluginBuilder) => void build.onResolve({ filter: /^pkg$/ }, () => ({ path })) },
  ]
  const hamur = context(rootDir, adapter("react", { plugins: plugins("/react.js") }), [
    adapter("vue", { plugins: plugins("/vue.js") }),
  ])
  const { resolves } = await loaded(hamur)
  const given = { path: "pkg", importer: "#hamur/routes", namespace: "hamur-virtual" }
  expect(resolves.map(({ callback }) => callback(given))).toEqual([{ path: "/react.js" }, undefined])
})

test("onResolve answers a library's own style id for any importer, as the client module of a page has it", async () => {
  const rootDir = await root()
  const id = "hamur-vue-style:/app/islands/vue/Card.vue.0.css"
  const hamur = context(rootDir, adapter("react"), [
    adapter("vue", {
      plugins: () => [
        {
          name: "vue",
          setup: (build) => void build.onResolve({ filter: /-style:/ }, ({ path }) => ({ path, namespace: "style" })),
        },
      ],
    }),
  ])
  const resolve = (await loaded(hamur)).resolves[0]!.callback
  const importer = join(rootDir, ".hamur/islands/index-client.js")
  expect(resolve({ path: id, importer, namespace: "file" })).toEqual({ path: id, namespace: "style" })
  expect(resolve({ path: id.replace("vue", "svelte"), importer, namespace: "file" })).toBeUndefined()
})

test("without island libraries the framework's plugins are its own, unwrapped", async () => {
  const rootDir = await root()
  const own = compiler("react")
  expect(libraryPlugins(context(rootDir, adapter("react", { plugins: () => [own] }), []), () => ({}) as never)).toEqual(
    [own],
  )
})

async function preactInReact() {
  const rootDir = await root()
  await Bun.write(join(rootDir, "app/islands/preact/Counter.tsx"), "export default () => <b />;\n")
  const preact = adapter("preact", { jsx: { runtime: "automatic", importSource: "preact" } })
  const hamur = context(rootDir, adapter("react", { jsx: { runtime: "automatic", importSource: "react" } }), [preact])
  const step = async (path: string, loadedText?: string) => {
    const steps = islandJsxSteps(preact, fileLibraries(hamur)).filter((candidate) =>
      candidate.sees(path, "file", loadedText !== undefined),
    )
    const out = steps.length
      ? await runChain(steps, loadedText ?? (await Bun.file(path).text()), {
          id: path,
          path,
          namespace: "file",
          loader: "tsx",
          target: "client",
          dev: false,
          rootDir,
        })
      : undefined
    return out && { contents: out.code, loader: out.loader }
  }
  return { rootDir, preact, hamur, step }
}

test("a JSX file of a library that is not the framework gets its import source; the framework's files do not", async () => {
  const { rootDir, step, hamur } = await preactInReact()
  expect(await step(join(rootDir, "app/islands/preact/Counter.tsx"))).toEqual({
    contents: "/** @jsxImportSource preact */ export default () => <b />;\n",
    loader: "tsx",
  })
  expect(await step(join(rootDir, "app/islands/preact/Counter.tsx"), "export default () => <i />;\n")).toEqual({
    contents: "/** @jsxImportSource preact */ export default () => <i />;\n",
    loader: "tsx",
  })
  expect(await step(join(rootDir, "app/pages/index.tsx"), "x")).toBeUndefined()
  expect(islandJsxSteps(hamur.adapter, fileLibraries(hamur))).toEqual([])
})

test("in hamur dev's client a JSX file of an island library also exports what is no component, so Fast Refresh does not accept its update", async () => {
  const { rootDir, preact, hamur } = await preactInReact()
  const path = join(rootDir, "app/islands/preact/Counter.tsx")
  const out = await runChain(islandJsxSteps(preact, fileLibraries(hamur), true), "export default () => <b />;\n", {
    id: path,
    path,
    namespace: "file",
    loader: "tsx",
    target: "client",
    dev: true,
    rootDir,
  })
  expect(out?.code).toContain("export const __hamurIslandLibrary = 0;")
})

test("a source with its own JSX pragma keeps it", () => {
  expect(withJsxImportSource("/** @jsxImportSource solid-js */\nx", "preact")).toBe(
    "/** @jsxImportSource solid-js */\nx",
  )
  expect(withJsxImportSource("x", "preact")).toBe("/** @jsxImportSource preact */ x")
})

test("an island a user /\\.tsx$/ plugin loads is bundled with its library's JSX import source", async () => {
  const { rootDir, preact, hamur } = await preactInReact()
  const user: Bun.BunPlugin = {
    name: "user-tsx",
    setup: (build) =>
      void build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => ({
        contents: await Bun.file(path).text(),
        loader: "tsx",
      })),
  }
  const plugins = withChain(islandJsxSteps(preact, fileLibraries(hamur)), [user], {
    target: "client",
    dev: false,
    rootDir,
  })
  const result = await Bun.build({
    entrypoints: [join(rootDir, "app/islands/preact/Counter.tsx")],
    target: "browser",
    jsx: { runtime: "automatic" },
    external: ["preact", "preact/*", "react", "react/*"],
    plugins,
    throw: false,
  })
  expect(result.success).toBe(true)
  expect(await result.outputs[0]!.text()).toContain("preact/jsx")
})

test("the React Compiler compiles a hook component of react's and leaves another library's alone", async () => {
  const { rootDir, preact, hamur } = await preactInReact()
  const counter = (from: string) => `import { useState } from "${from}";
export default function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
`
  await Bun.write(join(rootDir, "app/islands/preact/Counter.tsx"), counter("preact/hooks"))
  await Bun.write(join(rootDir, "app/components/Counter.tsx"), counter("react"))
  const libraries = fileLibraries(hamur)
  const built = async (file: string) => {
    const result = await Bun.build({
      entrypoints: [join(rootDir, file)],
      target: "browser",
      reactCompiler: true,
      jsx: { runtime: "automatic" },
      external: ["preact", "preact/*", "react", "react/*"],
      plugins: withChain([...islandJsxSteps(preact, libraries), reactCompilerOptOutStep(libraries)], [], {
        target: "client",
        dev: false,
        rootDir,
      }),
    })
    return result.outputs[0]!.text()
  }
  const island = await built("app/islands/preact/Counter.tsx")
  expect(island).toContain("preact/jsx")
  expect(island).not.toContain("react/compiler-runtime")
  expect(await built("app/components/Counter.tsx")).toContain("react/compiler-runtime")
})
