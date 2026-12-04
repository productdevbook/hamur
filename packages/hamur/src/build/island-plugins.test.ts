import { afterEach, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Adapter } from "../adapter/types.ts"
import type { HamurContext } from "./context.ts"
import { islandJsxSteps, islandLibraryPlugins, islandScope, withJsxImportSource } from "./island-plugins.ts"
import { runChain, withChain } from "./transform-chain.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

type Load = (args: { path: string; namespace: string; loader: string; defer: () => Promise<void> }) => unknown
type Resolve = (args: { path: string; importer: string; namespace: string }) => unknown

async function setup(adapter: Partial<Adapter> & { plugins?: Adapter["plugins"] }) {
  const rootDir = realpathSync(await mkdtemp(join(tmpdir(), "hamur-island-plugins-")))
  dirs.push(rootDir)
  const serverEntry = join(rootDir, "adapter/server.ts")
  await Bun.write(serverEntry, "export {};\n")
  await Bun.write(join(rootDir, "adapter/package.json"), "{}\n")
  await Bun.write(join(rootDir, "app/islands/Counter.tsx"), "export default () => <b />;\n")
  const library = {
    name: "preact",
    extensions: [".tsx"],
    clientEntry: "",
    serverEntry,
    peers: [],
    ...adapter,
  } as Adapter
  const hamur = {
    options: { rootDir, srcDir: join(rootDir, "app") },
    islandLibraries: [library],
  } as unknown as HamurContext
  const loads: Array<{ constraints: { filter: RegExp }; callback: Load }> = []
  const resolves: Array<{ constraints: { filter: RegExp }; callback: Resolve }> = []
  const builder = {
    onLoad: (constraints: { filter: RegExp }, callback: Load) => void loads.push({ constraints, callback }),
    onResolve: (constraints: { filter: RegExp }, callback: Resolve) => void resolves.push({ constraints, callback }),
    config: {},
  }
  for (const plugin of islandLibraryPlugins(hamur, {
    target: "client",
    dev: false,
    hmr: false,
    rootDir,
    buildDir: join(rootDir, ".hamur"),
  }))
    await plugin.setup(builder as never)
  const load = async (path: string, namespace = "file") => {
    for (const { constraints, callback } of loads) {
      if (!constraints.filter.test(path)) continue
      const result = await callback({ path, namespace, loader: "tsx", defer: async () => {} })
      if (result) return result
    }
    return undefined
  }
  const step = async (path: string, loaded?: string) => {
    const steps = islandJsxSteps(library, islandScope(hamur, library)).filter((candidate) =>
      candidate.sees(path, "file", loaded !== undefined),
    )
    const out = steps.length
      ? await runChain(steps, loaded ?? (await Bun.file(path).text()), {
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
  return { rootDir, load, step, resolves, library, hamur }
}

test("a library's onLoad runs for the files under app/islands/ and for nothing else of the app", async () => {
  const seen: string[] = []
  const { rootDir, load } = await setup({
    plugins: () => [
      {
        name: "fake",
        setup: (build) =>
          void build.onLoad(
            { filter: /\.tsx$/ },
            ({ path }) => (seen.push(path), { contents: "export {};", loader: "js" }),
          ),
      },
    ],
  })
  expect(await load(join(rootDir, "app/pages/index.tsx"))).toBeUndefined()
  expect(await load(join(rootDir, "app/components/Card.tsx"))).toBeUndefined()
  expect(seen).toEqual([])
  expect(await load(join(rootDir, "app/islands/Counter.tsx"))).toEqual({ contents: "export {};", loader: "js" })
  expect(await load(join(rootDir, "node_modules/x/index.tsx"))).toEqual({ contents: "export {};", loader: "js" })
  expect(await load(join(rootDir, "adapter/Island.tsx"))).toEqual({ contents: "export {};", loader: "js" })
  expect(seen).toEqual([
    join(rootDir, "app/islands/Counter.tsx"),
    join(rootDir, "node_modules/x/index.tsx"),
    join(rootDir, "adapter/Island.tsx"),
  ])
})

test("a module the plugin made in its own namespace is never refused", async () => {
  const { load } = await setup({
    plugins: () => [
      {
        name: "fake",
        setup: (build) =>
          void build.onLoad({ filter: /.*/, namespace: "fake-style" }, () => ({ contents: "a{}", loader: "css" })),
      },
    ],
  })
  expect(await load("fake-style:a.css", "fake-style")).toEqual({ contents: "a{}", loader: "css" })
})

test("onResolve runs for an importer under app/islands/ and not for a page", async () => {
  const { rootDir, resolves } = await setup({
    plugins: () => [
      { name: "fake", setup: (build) => void build.onResolve({ filter: /^vue$/ }, () => ({ path: "/runtime.js" })) },
    ],
  })
  const resolve = resolves[0]!.callback
  expect(resolve({ path: "vue", importer: join(rootDir, "app/islands/Counter.tsx"), namespace: "file" })).toEqual({
    path: "/runtime.js",
  })
  expect(resolve({ path: "vue", importer: join(rootDir, "app/pages/index.ts"), namespace: "file" })).toBeUndefined()
})

test("an island of a library with JSX settings gets its import source, from the plugin's result or from the file", async () => {
  const jsx = { runtime: "automatic" as const, importSource: "preact" }
  const compiled = await setup({
    jsx,
    plugins: () => [
      {
        name: "fake",
        setup: (build) =>
          void build.onLoad({ filter: /\.tsx$/ }, () => ({ contents: "const a = <b />;", loader: "tsx" })),
      },
    ],
  })
  expect(await compiled.load(join(compiled.rootDir, "app/islands/Counter.tsx"))).toEqual({
    contents: "/** @jsxImportSource preact */ const a = <b />;",
    loader: "tsx",
  })
  const plain = await setup({ jsx })
  expect(await plain.load(join(plain.rootDir, "app/islands/Counter.tsx"))).toBeUndefined()
  expect(await plain.step(join(plain.rootDir, "app/islands/Counter.tsx"))).toEqual({
    contents: "/** @jsxImportSource preact */ export default () => <b />;\n",
    loader: "tsx",
  })
  expect(await plain.step(join(plain.rootDir, "app/pages/index.tsx"))).toBeUndefined()
})

test("a source with its own JSX pragma keeps it", () => {
  expect(withJsxImportSource("/** @jsxImportSource solid-js */\nx", "preact")).toBe(
    "/** @jsxImportSource solid-js */\nx",
  )
  expect(withJsxImportSource("x", "preact")).toBe("/** @jsxImportSource preact */ x")
})

test("an island another plugin loaded as JSX still gets its import source", async () => {
  const plain = await setup({ jsx: { runtime: "automatic", importSource: "preact" } })
  const island = join(plain.rootDir, "app/islands/Counter.tsx")
  expect(await plain.step(island, "export default () => <i />;\n")).toEqual({
    contents: "/** @jsxImportSource preact */ export default () => <i />;\n",
    loader: "tsx",
  })
})

test("an island a user /\\.tsx$/ plugin loads is bundled with its library's JSX import source", async () => {
  const { rootDir, library, hamur } = await setup({ jsx: { runtime: "automatic", importSource: "preact" } })
  const user: Bun.BunPlugin = {
    name: "user-tsx",
    setup: (build) =>
      void build.onLoad({ filter: /\.tsx$/ }, async ({ path }) => ({
        contents: await Bun.file(path).text(),
        loader: "tsx",
      })),
  }
  const plugins = withChain(islandJsxSteps(library, islandScope(hamur, library)), [user], {
    target: "client",
    dev: false,
    rootDir,
  })
  const result = await Bun.build({
    entrypoints: [join(rootDir, "app/islands/Counter.tsx")],
    target: "browser",
    jsx: { runtime: "automatic" },
    external: ["preact", "preact/*", "react", "react/*"],
    plugins,
    throw: false,
  })
  expect(result.success).toBe(true)
  expect(await result.outputs[0]!.text()).toContain("preact/jsx")
})
