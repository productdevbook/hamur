import { afterAll, beforeAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { throughInlineMap, type SourceMapV3 } from "../shared/sourcemap.ts"
import { addBuildLogSink, setBuildLogLevel } from "../log/index.ts"
import {
  createChainCache,
  createInspectStore,
  inspectFinal,
  inspectKey,
  runChain,
  withChain,
  type ChainStep,
  type StepContext,
} from "./transform-chain.ts"

const inline = (map: SourceMapV3) =>
  `//# sourceMappingURL=data:application/json;base64,${Buffer.from(JSON.stringify(map)).toString("base64")}`
const ctx: StepContext = {
  id: "/app/a.vue",
  path: "/app/a.vue",
  namespace: "file",
  loader: "ts",
  target: "client",
  dev: false,
  rootDir: "/app",
}
const step = (name: string, transform: ChainStep["transform"], extra: Partial<ChainStep> = {}): ChainStep => ({
  name,
  files: /\.ts$/,
  sees: () => true,
  transform,
  ...extra,
})

const original = "<template />\nconst a = 1;\nconst b = 2;\n"
const compiled = `const a = 1;\nconst b = 2;\n${inline({ version: 3, sources: ["a.vue"], sourcesContent: [original], names: [], mappings: "AACA;AACA" })}`

test("a step without a map keeps the incoming inline map byte for byte and sees the code without it", async () => {
  let seen = ""
  const out = await runChain([step("x", (code) => ((seen = code), `import "y"; ${code}`))], compiled, ctx)
  expect(seen).toBe("const a = 1;\nconst b = 2;")
  expect(out).toEqual({ code: `import "y"; ${compiled}`, loader: "ts" })
})

test("a step's map is composed with the incoming one into one inline map that the overlay maps through", async () => {
  const added: SourceMapV3 = { version: 3, sources: ["a.vue"], names: [], mappings: ";AAAA;AACA" }
  const out = await runChain([step("x", (code) => ({ code: `// added\n${code}`, map: added }))], compiled, ctx)
  expect(out!.code.match(/sourceMappingURL/g)).toHaveLength(1)
  expect(throughInlineMap({ source: "a.vue", line: 3, column: 1, content: out!.code })).toMatchObject({
    line: 3,
    content: original,
  })
  expect(throughInlineMap({ source: "a.vue", line: 2, column: 1, content: out!.code })).toMatchObject({ line: 2 })
})

test("a step that changes only the source map is not dropped", async () => {
  const added: SourceMapV3 = { version: 3, sources: ["a.ts"], names: [], mappings: "AAAA" }
  const out = await runChain([step("x", (code) => ({ code, map: added }))], "const a = 1;\n", ctx)
  expect(out!.code.startsWith("const a = 1;\n")).toBe(true)
  expect(out!.code).toContain("sourceMappingURL")
})

test("steps run in order, filter.code is tested on the code each one gets, and nothing changed gives undefined", async () => {
  const order: string[] = []
  const steps = [
    step("one", (code) => (order.push("one"), code.replace("1", "X"))),
    step("skipped", () => (order.push("skipped"), "never"), { code: /\b1\b/ }),
    step("two", () => (order.push("two"), undefined)),
  ]
  const out = await runChain(steps, "const a = 1;\n", ctx)
  expect(order).toEqual(["one", "two"])
  expect(out!.code).toBe("const a = X;\n")
  expect(await runChain([step("same", (code) => code)], "const a = 1;\n", ctx)).toBeUndefined()
})

test("a transform that returns no code is refused", async () => {
  await expect(runChain([step("empty", () => ({ loader: "ts" }) as never)], "x", ctx)).rejects.toThrow(
    `HAMUR_E1393 transform "empty" returned no code for ${ctx.id}`,
  )
})

test("a loader Bun does not have is refused", async () => {
  await expect(runChain([step("md", () => ({ code: "x", loader: "mdx" as Bun.Loader }))], "x", ctx)).rejects.toThrow(
    `HAMUR_E1394 transform "md" returned loader "mdx"; use one of Bun's loaders (js, jsx, ts, tsx, css, json, text`,
  )
})

let dir = ""
beforeAll(async () => {
  dir = realpathSync(await mkdtemp(join(tmpdir(), "hamur-chain-")))
  await writeFile(
    join(dir, "entry.ts"),
    `import note from "./note.txt";\nimport value from "./plain.ts";\nexport default [note, value];\n`,
  )
  await writeFile(join(dir, "plain.ts"), `export default "PLAIN";\n`)
  await writeFile(join(dir, "note.txt"), "NOTE")
})
afterAll(() => rm(dir, { recursive: true, force: true }))

test("the last plugin reads only the files some step sees, with the extension's loader, and skips the rest", async () => {
  const seen: Array<[string, string]> = []
  const steps: ChainStep[] = [
    {
      name: "txt",
      files: /\.txt$/,
      sees: (path) => path.endsWith(".txt"),
      transform: (code, { path, loader }) => (
        seen.push([path, loader]),
        { code: `export default ${JSON.stringify(`txt:${code}`)};`, loader: "js" }
      ),
    },
  ]
  const result = await Bun.build({
    entrypoints: [join(dir, "entry.ts")],
    target: "bun",
    plugins: withChain(steps, [], ctx),
    throw: false,
  })
  expect(result.success).toBe(true)
  const text = await result.outputs[0]!.text()
  expect(text).toContain("txt:NOTE")
  expect(text).toContain("PLAIN")
  expect(seen).toEqual([[join(dir, "note.txt"), "text"]])
})

test("the cache keys on the code, the module, the target and the steps: one run per edit, an edit replaces the file's entry", async () => {
  let calls = 0
  const counting = step("count", (code) => (calls++, `${code}// x`))
  const cache = createChainCache()
  const run = (code: string, extra: Partial<StepContext> = {}, steps = [counting]) =>
    runChain(steps, code, { ...ctx, ...extra }, cache)
  const first = await run("const a = 1;\n")
  expect(await run("const a = 1;\n")).toEqual(first)
  expect(calls).toBe(1)
  await run("const a = 2;\n")
  expect(calls).toBe(2)
  await run("const a = 2;\n")
  expect(calls).toBe(2)
  expect(cache.size).toBe(1)
  await run("const a = 2;\n", { target: "server" })
  await run("const a = 2;\n", { id: "/app/b.vue" })
  expect(calls).toBe(4)
  await run("const a = 2;\n", {}, [counting, step("other", () => undefined)])
  expect(calls).toBe(5)
  expect(cache.size).toBe(3)
})

test("a step's version is part of the key, and a throw is not cached", async () => {
  let version = 0
  let calls = 0
  const versioned = step("v", (code) => (calls++, `${code}// x`), { version: () => version })
  const cache = createChainCache()
  await runChain([versioned], "a", ctx, cache)
  await runChain([versioned], "a", ctx, cache)
  expect(calls).toBe(1)
  version = 1
  await runChain([versioned], "a", ctx, cache)
  expect(calls).toBe(2)
  const failing = step("boom", () => {
    calls++
    throw new Error("no")
  })
  await expect(runChain([failing], "b", ctx, cache)).rejects.toThrow("no")
  await expect(runChain([failing], "b", ctx, cache)).rejects.toThrow("no")
  expect(calls).toBe(4)
})

test("in dev with debug on, each run logs the transforms applied and their time; a cache hit and a build log nothing", async () => {
  const lines: string[] = []
  const remove = addBuildLogSink({
    write: (record) => void (record.level === "debug" && lines.push(`${record.bindings.name} ${record.msg}`)),
  })
  const previous = setBuildLogLevel("debug")
  try {
    const steps = [step("one", (code) => `${code}1`), step("quiet", () => undefined), step("two", (code) => `${code}2`)]
    const dev = { ...ctx, dev: true }
    const cache = createChainCache()
    await runChain(steps, "x", dev, cache)
    await runChain(steps, "x", dev, cache)
    await runChain(steps, "y", ctx)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^hamur transforms a\.vue \(client\): one \d+\.\d ms, two \d+\.\d ms$/)
  } finally {
    setBuildLogLevel(previous)
    remove()
  }
})

test("a step's version is asked for the module's id, so one module's change leaves another's cache entry alone", async () => {
  const versions: Record<string, number> = { "/app/a.vue": 0, "/app/b.vue": 0 }
  const asked: string[] = []
  let calls = 0
  const versioned = step("per-file", (code) => (calls++, `${code}// x`), {
    version: (id) => (asked.push(id), versions[id]!),
  })
  const cache = createChainCache()
  const other: StepContext = { ...ctx, id: "/app/b.vue", path: "/app/b.vue" }
  await runChain([versioned], "a", ctx, cache)
  await runChain([versioned], "a", other, cache)
  versions["/app/a.vue"] = 1
  await runChain([versioned], "a", ctx, cache)
  await runChain([versioned], "a", other, cache)
  expect(calls).toBe(3)
  expect(new Set(asked)).toEqual(new Set(["/app/a.vue", "/app/b.vue"]))
})

test("a check runs after the transforms on the final code, on every load past a cache hit, with code tested on the source", async () => {
  const seen: Array<{ code: string; source: string | undefined; loader: string }> = []
  let transforms = 0
  const steps = [
    step("check", (code, { source, loader }) => void seen.push({ code, source, loader }), {
      check: true,
      code: /SOURCE/,
    }),
    step("rewrite", (code) => (transforms++, { code: code.replace("SOURCE", "FINAL"), loader: "js" as const })),
  ]
  const cache = createChainCache()
  const loaded = { ...ctx, source: "const SOURCE = 1;\n" }
  const out = await runChain(steps, "const SOURCE = 1;\n", loaded, cache)
  expect(out).toEqual({ code: "const FINAL = 1;\n", loader: "js" })
  await runChain(steps, "const SOURCE = 1;\n", loaded, cache)
  expect(transforms).toBe(1)
  expect(seen).toEqual([
    { code: "const FINAL = 1;\n", source: "const SOURCE = 1;\n", loader: "js" },
    { code: "const FINAL = 1;\n", source: "const SOURCE = 1;\n", loader: "js" },
  ])
  await runChain(steps, "const OTHER = 1;\n", { ...ctx, source: "const OTHER = 1;\n" }, cache)
  expect(seen).toHaveLength(2)
})

test("a check of a plugin's result reads the file as written, and a check that returns a value fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-chain-check-"))
  try {
    const file = join(dir, "a.vue")
    await writeFile(file, "<script>const SOURCE = 1;</script>\n")
    const sources: Array<string | undefined> = []
    const reading = step("reading", (_code, { source }) => void sources.push(source), { check: true })
    expect(await runChain([reading], "const compiled = 1;\n", { ...ctx, id: file, path: file })).toBeUndefined()
    expect(sources).toEqual(["<script>const SOURCE = 1;</script>\n"])
    const changing = step("changing", (code) => code, { check: true })
    await expect(runChain([changing], "x", { ...ctx, id: file, path: file })).rejects.toThrow(
      `HAMUR_E1392 hamur: chain check "changing" returned a result; a check never changes code`,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("with a store, each step that returned a result records its name, the loader it received, its text and its time, per module and target", async () => {
  const store = createInspectStore()
  const steps = [
    step("first", () => ({ code: "const b = 1;\n", loader: "js" })),
    step("idle", () => undefined),
    step("second", (code, { loader }) => `${code}// ${loader}\n`),
  ]
  await runChain(
    steps,
    `const a = 1;\n${inline({ version: 3, sources: [], names: [], mappings: "" })}`,
    ctx,
    undefined,
    store,
  )
  await runChain(steps, "const a = 1;\n", { ...ctx, target: "server" }, undefined, store)
  expect([...store.keys()]).toEqual([inspectKey("client", ctx.id), inspectKey("server", ctx.id)])
  const entry = store.get(inspectKey("client", ctx.id))!
  expect(entry).toMatchObject({ id: ctx.id, target: "client", loader: "ts", input: "const a = 1;" })
  expect(entry.steps.map(({ name, loader, code }) => [name, loader, code])).toEqual([
    ["first", "ts", "const b = 1;\n"],
    ["second", "js", "const b = 1;\n// js\n"],
  ])
  expect(entry.steps.every(({ ms }) => ms >= 0)).toBe(true)
  expect(inspectFinal(entry)).toBe("const b = 1;\n// js\n")
})

test("a second run of the module replaces its entry and a module no step changed keeps its input as the final text", async () => {
  const store = createInspectStore()
  await runChain([step("x", (code) => `${code}// 1`)], "a", ctx, undefined, store)
  await runChain([step("x", (code) => `${code}// 2`)], "b", ctx, undefined, store)
  expect(store.size).toBe(1)
  expect(inspectFinal(store.get(inspectKey("client", ctx.id))!)).toBe("b// 2")
  await runChain([step("none", () => undefined)], "c", ctx, undefined, store)
  expect(inspectFinal(store.get(inspectKey("client", ctx.id))!)).toBe("c")
})

test("a dev cache hit leaves the recorded entry as it was", async () => {
  const store = createInspectStore()
  const cache = createChainCache()
  let runs = 0
  const counting = step("count", (code) => ((runs += 1), `${code}!`))
  await runChain([counting], "a", { ...ctx, dev: true }, cache, store)
  const first = store.get(inspectKey("client", ctx.id))
  await runChain([counting], "a", { ...ctx, dev: true }, cache, store)
  expect(runs).toBe(1)
  expect(store.get(inspectKey("client", ctx.id))).toBe(first)
})

test("a build through withChain records the files a step changed when options.inspect is set, and a build without it leaves the store alone", async () => {
  const steps: ChainStep[] = [
    {
      name: "plain-edit",
      files: /plain\.ts$/,
      sees: (path) => path.endsWith("plain.ts"),
      transform: (code) => code.replace("PLAIN", "EDITED"),
    },
  ]
  const store = createInspectStore()
  const build = (inspect?: ReturnType<typeof createInspectStore>) =>
    Bun.build({
      entrypoints: [join(dir, "entry.ts")],
      target: "bun",
      plugins: withChain(steps, [], { ...ctx, ...(inspect ? { inspect } : {}) }),
      throw: false,
    })
  expect((await build(store)).success).toBe(true)
  const entry = store.get(inspectKey("client", join(dir, "plain.ts")))!
  expect(entry.input).toBe(`export default "PLAIN";\n`)
  expect(entry.steps.map((recorded) => [recorded.name, recorded.code])).toEqual([
    ["plain-edit", `export default "EDITED";\n`],
  ])
  expect([...store.keys()]).toEqual([inspectKey("client", join(dir, "plain.ts"))])
  const again = store.size
  expect((await build()).success).toBe(true)
  expect(store.size).toBe(again)
})

test("hamur:css-imports rewrites #, bare and relative @imports, leaves url() alone and throws the ~ message with its line", async () => {
  const { cssImportsStep } = await import("./css-imports.ts")
  const root = realpathSync(await mkdtemp(join(tmpdir(), "css-imports-")))
  try {
    await Bun.write(join(root, "package.json"), JSON.stringify({ imports: { "#app/*": "./app/*" } }))
    await Bun.write(join(root, "app/theme/base.css"), "a{}")
    await Bun.write(join(root, "app/local.css"), "b{}")
    await Bun.write(join(root, "node_modules/kit-css/package.json"), JSON.stringify({ name: "kit-css" }))
    await Bun.write(join(root, "node_modules/kit-css/reset.css"), "c{}")
    const step = cssImportsStep(root)
    const file = join(root, "app/a.css")
    const run = (code: string) =>
      step.transform(code, {
        id: file,
        path: file,
        namespace: "file",
        loader: "css",
        target: "client",
        dev: false,
        rootDir: root,
      })
    const code = [
      `@import "#app/theme/base.css";`,
      `@import url('kit-css/reset.css') layer(base);`,
      `@import "local.css";`,
      `@import "./local.css";`,
      `.x { background: url("#app/theme/base.css"); }`,
      `/* @import "#app/theme/base.css"; */`,
    ].join("\n")
    expect(await run(code)).toBe(
      [
        `@import "./theme/base.css";`,
        `@import url('../node_modules/kit-css/reset.css') layer(base);`,
        `@import "local.css";`,
        `@import "./local.css";`,
        `.x { background: url("#app/theme/base.css"); }`,
        `/* @import "#app/theme/base.css"; */`,
      ].join("\n"),
    )
    expect(await run(`@import "./local.css";\n`)).toBeUndefined()
    expect(() => run(`a{}\n\n@import "~pkg/x.css";`)).toThrow('app/a.css:3: HAMUR_E1388 remove the ~ from "~pkg/x.css"')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
