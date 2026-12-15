import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanLayeredTools } from "../build/layers.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { scanTools } from "./tools.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const tool = (extra = "") =>
  `import { defineTool } from "hamur/app";\nexport default defineTool({ ${extra}description: "d", execute: () => 1 });\n`

async function scan(files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-tools-"))
  dirs.push(dir)
  for (const [file, source] of Object.entries(files)) {
    await mkdir(join(dir, file, ".."), { recursive: true })
    await writeFile(join(dir, file), source)
  }
  return { dir, run: () => scanTools({ toolsDir: dir }) }
}

test("the name is the file name, or a string or template literal `name` property", async () => {
  const { dir, run } = await scan({
    "search-posts.ts": tool(),
    "b.ts": tool(`name: "find", `),
    "c.mjs": tool("name: `tick`, "),
    "d.js": tool(`"name": 'single', `),
  })
  expect(await run()).toEqual([
    { name: "find", path: join(dir, "b.ts") },
    { name: "tick", path: join(dir, "c.mjs") },
    { name: "single", path: join(dir, "d.js") },
    { name: "search-posts", path: join(dir, "search-posts.ts") },
  ])
})

test("a missing directory has no tools", async () => {
  expect(await scanTools({ toolsDir: "/nonexistent/tools" })).toEqual([])
})

test("a name that is not one string literal is a scan error", async () => {
  for (const extra of [`name: prefix + "x", `, "name: `a${b}`, ", "name, ", `name: "a" + "b", `]) {
    await expect(
      (await scan({ "x.ts": `const prefix = "p", b = 1, name = "n";\n${tool(extra)}` })).run(),
    ).rejects.toThrow("app/tools/x.ts: HAMUR_E1081 name must be a string literal")
  }
})

test("a file without export default defineTool({ … }) is a scan error", async () => {
  for (const source of [
    "const tool = {};\nexport default tool;\n",
    "export const a = 1;\n",
    `export default somethingElse({ description: "d" });\n`,
    `export default defineTool(config);\n`,
  ]) {
    await expect((await scan({ "x.ts": source })).run()).rejects.toThrow(
      "app/tools/x.ts must export default defineTool({ … })",
    )
  }
})

test("a name outside A-Z a-z 0-9 _ - . or over 128 characters is a scan error", async () => {
  await expect((await scan({ "my tool.ts": tool() })).run()).rejects.toThrow(
    `app/tools/my tool.ts: HAMUR_E1084 tool name "my tool" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."`,
  )
  const long = "a".repeat(129)
  await expect((await scan({ [`${long}.ts`]: tool() })).run()).rejects.toThrow(
    `tool name "${long}" must be 1 to 128 characters`,
  )
  await expect((await scan({ "x.ts": tool(`name: "a/b", `) })).run()).rejects.toThrow(
    `app/tools/x.ts: HAMUR_E1084 tool name "a/b" must be 1 to 128 characters`,
  )
  expect(await (await scan({ [`${"a".repeat(128)}.ts`]: tool(), "A_b.c-1.ts": tool() })).run()).toHaveLength(2)
})

test(".client and .server suffixes are scan errors", async () => {
  await expect((await scan({ "search.client.ts": tool() })).run()).rejects.toThrow(
    "app/tools/search.client.ts: HAMUR_E1083 tools run in the browser only; drop the .client suffix",
  )
  await expect((await scan({ "search.server.ts": tool() })).run()).rejects.toThrow(
    "tools run in the browser only; drop the .server suffix",
  )
})

test("two tools with one name are an error, from file names or `name` properties", async () => {
  const same = await scan({ "search.ts": tool(), "search.js": tool() })
  await expect(same.run()).rejects.toThrow(
    `Two tools named "search": ${join(same.dir, "search.js")} and ${join(same.dir, "search.ts")}`,
  )
  const named = await scan({ "find.ts": tool(`name: "search", `), "search.ts": tool() })
  await expect(named.run()).rejects.toThrow(
    `Two tools named "search": ${join(named.dir, "find.ts")} and ${join(named.dir, "search.ts")}`,
  )
})

test("_x, .x, test, spec, d.ts files and subdirectories are ignored", async () => {
  const { dir, run } = await scan({
    "_x.ts": "export default 1;",
    ".x.ts": "export default 1;",
    "x.test.ts": "export default 1;",
    "x.spec.ts": "export default 1;",
    "x.d.ts": "export default 1;",
    "sub/x.ts": "export default 1;",
    "notes.md": "x",
    "ok.ts": tool(),
  })
  expect(await run()).toEqual([{ name: "ok", path: join(dir, "ok.ts") }])
})

test("TypeScript types, satisfies and nested name keys do not break the read", async () => {
  const { dir, run } = await scan({
    "a.ts": `import { defineTool } from "hamur/app";\nexport default defineTool<{ q: string }>({\n  description: "d",\n  inputSchema: { type: "object", properties: { name: { type: "string" } } },\n  async execute({ q }: { q: string }): Promise<number> { return q.length as number; },\n});\n`,
    "b.ts": `import { defineTool } from "hamur/app";\nexport default defineTool({ name: "named", description: "d", execute: () => ({ name: "inner" }) } satisfies { name: string; description: string; execute(): unknown });\n`,
  })
  expect(await run()).toEqual([
    { name: "a", path: join(dir, "a.ts") },
    { name: "named", path: join(dir, "b.ts") },
  ])
})

async function layered(layout: Record<string, Record<string, string>>) {
  const root = await mkdtemp(join(tmpdir(), "hamur-tools-layers-"))
  dirs.push(root)
  const srcDirs: string[] = []
  for (const [name, files] of Object.entries(layout)) {
    const src = join(root, name, "app")
    srcDirs.push(src)
    for (const [file, source] of Object.entries(files)) {
      await mkdir(join(src, "tools"), { recursive: true })
      await writeFile(join(src, "tools", file), source)
    }
  }
  const [first, ...rest] = srcDirs
  const options = {
    rootDir: join(first!, ".."),
    srcDir: first,
    serverDir: join(root, "server"),
    layers: rest.map((srcDir) => ({ rootDir: join(srcDir, ".."), srcDir, serverDir: join(srcDir, "..", "server") })),
  } as unknown as ResolvedConfig
  return { root, options }
}

test("scanLayeredTools keeps the app's file for a name, then the earlier layer's", async () => {
  const { root, options } = await layered({
    app: { "search.ts": tool(), "own.ts": tool() },
    one: { "search.ts": tool(), "shared.ts": tool() },
    two: { "shared.ts": tool(), "search.js": tool(), "last.ts": tool() },
  })
  const found = await scanLayeredTools(options)
  expect(found.map((entry) => [entry.name, posix(entry.path.slice(root.length + 1))])).toEqual([
    ["own", "app/app/tools/own.ts"],
    ["search", "app/app/tools/search.ts"],
    ["shared", "one/app/tools/shared.ts"],
    ["last", "two/app/tools/last.ts"],
  ])
})

test("an exposedTo entry that is not an origin is a scan error naming its index", async () => {
  await expect(
    (await scan({ "x.ts": tool(`exposedTo: ["https://a.example", "agent.example"], `) })).run(),
  ).rejects.toThrow(
    'app/tools/x.ts: HAMUR_E1077 exposedTo[1] "agent.example" must be an origin such as "https://agent.example"',
  )
  await expect((await scan({ "x.ts": tool(`exposedTo: ["https://a.example/path"], `) })).run()).rejects.toThrow(
    "exposedTo[0]",
  )
  expect(
    await (await scan({ "x.ts": tool(`exposedTo: ["https://a.example", "http://localhost:3000"], `) })).run(),
  ).toHaveLength(1)
  expect(await (await scan({ "x.ts": `const o = ["x"];\n${tool("exposedTo: o, ")}` })).run()).toHaveLength(1)
})

test("an unknown annotations key is a scan error; the five known keys and a non-literal pass", async () => {
  await expect(
    (await scan({ "x.ts": tool(`annotations: { readOnlyHint: true, readonly: true }, `) })).run(),
  ).rejects.toThrow(
    'app/tools/x.ts: HAMUR_E1078 annotations has no key "readonly"; it takes title, readOnlyHint, destructiveHint, idempotentHint, openWorldHint',
  )
  const known = `annotations: { title: "T", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }, `
  expect(await (await scan({ "x.ts": tool(known) })).run()).toHaveLength(1)
  expect(await (await scan({ "x.ts": `const a = {};\n${tool("annotations: a, ")}` })).run()).toHaveLength(1)
})
