import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { peerPlugin } from "./peers.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all([
    ...apps.splice(0).map((app) => app.cleanup()),
    ...dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  ])
})

async function built(files: Record<string, string>, buildConfig: string, prepare?: (app: FakeApp) => Promise<void>) {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: ${buildConfig} }));`,
  )
  apps.push(app)
  await prepare?.(app)
  const outputs = await build(await createContext({ rootDir: app.root }))
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  return {
    outputs,
    client: await texts(join(app.root, ".output/public/_hamur"), /\.js$/),
    server: await texts(join(app.root, ".output/server"), /\.mjs$/),
  }
}

const store = (name: string, marker: string): Record<string, string> => ({
  [`${name}/package.json`]: JSON.stringify({ name, version: "1.0.0", type: "module", main: "index.js" }),
  [`${name}/index.js`]: `export default ${JSON.stringify(marker)};\n`,
})

async function linkedStore(app: FakeApp): Promise<void> {
  const outside = await mkdtemp(join(tmpdir(), "hamur-dedupe-"))
  dirs.push(outside)
  const write = async (file: string, content: string) => {
    await mkdir(join(outside, file, ".."), { recursive: true })
    await writeFile(join(outside, file), content)
  }
  await write(
    "package.json",
    JSON.stringify({ name: "linked-store", version: "1.0.0", type: "module", main: "index.js" }),
  )
  await write("index.js", `import zustand from "zustand";\nexport default () => zustand;\n`)
  for (const [file, content] of Object.entries(store("zustand", "ZUSTAND_LINKED_COPY")))
    await write(`node_modules/${file}`, content)
  for (const [file, content] of Object.entries(store("zustand", "ZUSTAND_APP_COPY")))
    await app.write(`node_modules/${file}`, content)
  await symlink(outside, join(app.root, "node_modules/linked-store"))
}

const PAGE = `import store from "linked-store";\nexport default () => String(store());\n`

test("a linked package that brings its own zustand leaves one copy in the client with build.dedupe", async () => {
  const without = await built({ "app/pages/index.ts": PAGE }, "{}", linkedStore)
  expect(without.client).toContain("ZUSTAND_LINKED_COPY")

  const deduped = await built({ "app/pages/index.ts": PAGE }, `{ dedupe: ["zustand"] }`, linkedStore)
  expect(deduped.client).toContain("ZUSTAND_APP_COPY")
  expect(deduped.client).not.toContain("ZUSTAND_LINKED_COPY")
  const copies = Object.keys(deduped.outputs.client.metafile!.inputs).filter((file) =>
    /(^|\/)node_modules\/zustand\//.test(file),
  )
  expect(copies).toHaveLength(1)
  expect(deduped.server).not.toContain("ZUSTAND_LINKED_COPY")
}, 60_000)

test("dedupe probes a package again in the same process only when its package.json changed", async () => {
  const app = await createApp(
    { "app/pages/index.ts": PAGE },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({framework:"fake",build:{dedupe:["zustand"]}}));`,
  )
  apps.push(app)
  await linkedStore(app)
  await app.write("node_modules/zustand/next.js", 'export default "NEXT_COPY"')
  const hamur = await createContext({ rootDir: app.root })
  const plugin = peerPlugin(hamur, { target: "browser" })
  const bundle = async (entry: string) => {
    await app.write(
      "node_modules/zustand/package.json",
      JSON.stringify({ name: "zustand", type: "module", exports: `./${entry}.js` }),
    )
    const result = await Bun.build({
      entrypoints: [join(app.root, "app/pages/index.ts")],
      target: "browser",
      plugins: [plugin],
    })
    return result.outputs[0]!.text()
  }
  const spawn = spyOn(Bun, "spawn")
  try {
    expect(await bundle("index")).toContain("ZUSTAND_APP_COPY")
    expect(await bundle("index")).toContain("ZUSTAND_APP_COPY")
    expect(spawn).toHaveBeenCalledTimes(1)
    expect(await bundle("next")).toContain("NEXT_COPY")
    expect(spawn).toHaveBeenCalledTimes(2)
  } finally {
    spawn.mockRestore()
  }
}, 60_000)

test("two files whose names differ only in case are each imported by their own name, in the client and the server", async () => {
  const { client, server } = await built(
    {
      "app/lib/Mapping.tsx": `export default (value: string) => "COMPONENT:" + value;\n`,
      "app/lib/mapping.ts": `export const mapping = "MAPPING_VALUE";\n`,
      "app/pages/index.ts": `import Mapping from "#app/lib/Mapping";\nimport { mapping } from "#app/lib/mapping";\nexport default () => Mapping(mapping);\n`,
    },
    "{}",
    (app) =>
      app.write("package.json", JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } })),
  )
  for (const text of [client, server]) {
    expect(text).toContain("COMPONENT:")
    expect(text).toContain("MAPPING_VALUE")
  }
}, 60_000)

test("build.conditions.client picks a package's custom export in the client build and not in the server build", async () => {
  const pick = {
    "node_modules/pick/package.json": JSON.stringify({
      name: "pick",
      version: "1.0.0",
      type: "module",
      exports: { ".": { custom: "./custom.js", default: "./default.js" } },
    }),
    "node_modules/pick/custom.js": `export default "PICK_CUSTOM";\n`,
    "node_modules/pick/default.js": `export default "PICK_DEFAULT";\n`,
    "app/pages/index.ts": `import pick from "pick";\nexport default () => pick;\n`,
  }
  const plain = await built(pick, "{}")
  expect(plain.client).toContain("PICK_DEFAULT")
  const custom = await built(pick, `{ conditions: { client: ["custom"] } }`)
  expect(custom.client).toContain("PICK_CUSTOM")
  expect(custom.client).not.toContain("PICK_DEFAULT")
  expect(custom.server).toContain("PICK_DEFAULT")
  expect(custom.server).not.toContain("PICK_CUSTOM")
  const server = await built(pick, `{ conditions: { server: ["custom"] } }`)
  expect(server.server).toContain("PICK_CUSTOM")
  expect(server.client).toContain("PICK_DEFAULT")
}, 60_000)

test('if (feature("BETA")) is absent from the client and server output without the flag and present with it', async () => {
  const files = {
    "app/pages/index.ts": `import { feature } from "bun:bundle";\nexport default () => {\n  if (feature("BETA")) return "BETA_BRANCH_MARKER";\n  return "STABLE";\n};\n`,
  }
  const off = await built(files, "{}")
  expect(off.client).toContain("STABLE")
  expect(off.client).not.toContain("BETA_BRANCH_MARKER")
  expect(off.server).not.toContain("BETA_BRANCH_MARKER")
  const on = await built(files, `{ features: ["BETA"] }`)
  expect(on.client).toContain("BETA_BRANCH_MARKER")
  expect(on.server).toContain("BETA_BRANCH_MARKER")
}, 60_000)

const NOISY = {
  "app/pages/index.ts": `export default () => {\n  console.log("DROP_LOG");\n  console.debug("DROP_DEBUG");\n  console.error("DROP_ERROR");\n  debugger;\n  return "page";\n};\n`,
}

test("build.drop.client removes console calls from the client bundle only", async () => {
  const dropped = await built(NOISY, `{ drop: { client: ["console"] } }`)
  expect(dropped.client).not.toMatch(/console\./)
  for (const marker of ["DROP_LOG", "DROP_DEBUG", "DROP_ERROR"]) {
    expect(dropped.client).not.toContain(marker)
    expect(dropped.server).toContain(marker)
  }
  const some = await built(NOISY, `{ drop: { client: ["console.log", "console.debug"] } }`)
  expect(some.client).not.toContain("DROP_LOG")
  expect(some.client).not.toContain("DROP_DEBUG")
  expect(some.client).toContain("DROP_ERROR")
  const kept = await built(NOISY, "{}")
  expect(kept.client).toMatch(/\bdebugger\s*[;}]/)
  const debuggerless = await built(NOISY, `{ drop: { client: ["debugger"] } }`)
  expect(debuggerless.client).not.toMatch(/\bdebugger\s*[;}]/)
  expect(debuggerless.client).toContain("DROP_LOG")
}, 60_000)

test("build.drop.server removes console.debug from the server bundle only", async () => {
  const dropped = await built(NOISY, `{ drop: { server: ["console.debug"] } }`)
  expect(dropped.server).not.toContain("DROP_DEBUG")
  expect(dropped.server).toContain("DROP_LOG")
  expect(dropped.client).toContain("DROP_DEBUG")
}, 60_000)

test("build.drop.server refuses the calls the server logger writes through", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "page";\n` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { drop: { server: ["console.warn"] } } }));`,
  )
  apps.push(app)
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `build.drop.server cannot drop "console.warn": the server logger writes through console.log, console.warn and console.error; drop "console.debug" or set server.logLevel`,
  )
})

const BARREL = 2000

async function barrelPackage(app: FakeApp): Promise<void> {
  await app.write(
    "node_modules/big-icons/package.json",
    JSON.stringify({ name: "big-icons", version: "1.0.0", type: "module", main: "index.js" }),
  )
  const exports: string[] = []
  for (let i = 0; i < BARREL; i++) {
    await app.write(`node_modules/big-icons/icons/i${i}.js`, `export default ${JSON.stringify(`ICON_${i}_MARKER`)};\n`)
    exports.push(`export { default as I${i} } from "./icons/i${i}.js";`)
  }
  await app.write("node_modules/big-icons/index.js", `${exports.join("\n")}\n`)
}

test("build.optimizeImports parses fewer inputs of a 2000-export barrel", async () => {
  const files = { "app/pages/index.ts": `import { I7 } from "big-icons";\nexport default () => I7;\n` }
  const inputs = (result: Awaited<ReturnType<typeof built>>) =>
    Object.keys(result.outputs.client.metafile!.inputs).filter((file) => /node_modules\/big-icons\//.test(file)).length
  const timed = async (config: string) => {
    const start = performance.now()
    const result = await built(files, config, barrelPackage)
    return { result, ms: Math.round(performance.now() - start) }
  }
  const without = await timed("{}")
  const optimized = await timed(`{ optimizeImports: ["big-icons"] }`)
  console.log(`timing: without optimizeImports ${without.ms} ms, ${inputs(without.result)} big-icons inputs`)
  console.log(`timing: with optimizeImports ${optimized.ms} ms, ${inputs(optimized.result)} big-icons inputs`)
  expect(inputs(without.result)).toBeGreaterThan(BARREL)
  expect(inputs(optimized.result)).toBeLessThan(inputs(without.result))
  expect(optimized.result.client).toContain("ICON_7_MARKER")
  expect(optimized.result.client).not.toContain("ICON_8_MARKER")
}, 180_000)

/** What a cold import of the page loads, including shared chunks but excluding later import()s. */
function pageInputs(build: Bun.BuildOutput, page: string): string {
  const chunks = build.metafile!.outputs
  const root = Object.keys(chunks).find((key) => chunks[key]!.entryPoint?.endsWith(`/app/pages/${page}.ts`))
  expect(root).toBeDefined()
  const queue = new Set([root!])
  const inputs = new Set<string>()
  for (const key of queue) {
    const chunk = chunks[key]!
    for (const file of Object.keys(chunk.inputs)) inputs.add(file)
    for (const edge of chunk.imports) if (edge.kind === "import-statement" && chunks[edge.path]) queue.add(edge.path)
  }
  return [...inputs].join("\n")
}

test("the client and server split pure re-exports in a named app and package by lazy page", async () => {
  const { outputs } = await built(
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", sideEffects: false }),
      "app/lib/index.ts": `export { default as first } from "./one"; export * from "./two"; export type { T } from "./types";`,
      "app/lib/one.ts": `export default () => "one";`,
      "app/lib/two.ts": `export const second = () => "two";`,
      "app/lib/types.ts": `export type T = string;`,
      "node_modules/parts/package.json": JSON.stringify({
        name: "parts",
        type: "module",
        main: "index.js",
        sideEffects: ["./init.js"],
      }),
      "node_modules/parts/index.js": `export { a as default } from "./a.js"; export { b } from "./b.js"; export { init } from "./init.js";`,
      "node_modules/parts/a.js": `export const a = () => "a";`,
      "node_modules/parts/init.js": `globalThis.__init = 1; export const init = 1;`,
      "node_modules/parts/b.js": `export const b = () => "b";`,
      "app/pages/one.ts": `import { first } from "../lib"; import a from "parts"; export default () => first() + a();`,
      "app/pages/two.ts": `import { second } from "../lib"; import { b } from "parts"; export default () => second() + b();`,
    },
    "{}",
  )
  for (const output of [outputs.client, outputs.server]) {
    const one = pageInputs(output, "one")
    const two = pageInputs(output, "two")
    for (const file of ["app/lib/one.ts", "parts/a.js"]) {
      expect(one).toContain(file)
      expect(two).not.toContain(file)
    }
    for (const file of ["app/lib/two.ts", "parts/b.js"]) {
      expect(two).toContain(file)
      expect(one).not.toContain(file)
    }
    for (const files of [one, two]) {
      expect(files).toContain("parts/init.js")
      expect(files).not.toContain("app/lib/types.ts")
    }
  }
})

test("a namespace stays whole and an app's sideEffects does not skip a nested package's initialization", async () => {
  const { outputs } = await built(
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", sideEffects: false }),
      "app/lib/index.ts": `export * from "./one"; export * from "./two";`,
      "app/lib/one.ts": `export const first = 1;`,
      "app/lib/two.ts": `export const second = 2;`,
      "app/local/package.json": JSON.stringify({ name: "local", type: "module" }),
      "app/local/index.ts": `export * from "./cycle"; export * from "./effect"; globalThis.local = 1;`,
      "app/local/cycle.ts": `export * from "./index"; export const local = 1;`,
      "app/local/effect.ts": `globalThis.init = 1;`,
      "app/pages/one.ts": `import * as values from "../lib"; import { local } from "../local"; export default () => JSON.stringify(values) + local;`,
    },
    "{}",
  )
  for (const output of [outputs.client, outputs.server]) {
    const inputs = pageInputs(output, "one")
    for (const file of ["lib/one.ts", "lib/two.ts", "local/index.ts", "local/cycle.ts", "local/effect.ts"])
      expect(inputs).toContain(file)
  }
})
