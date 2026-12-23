import { afterAll, afterEach, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import type { HamurContext } from "./context.ts"
import { globSource, rewriteGlobs, type GlobRecord, type GlobSpec } from "./glob.ts"

let root = ""
const hamur = () =>
  ({
    options: {
      rootDir: root,
      buildDir: join(root, ".hamur"),
      outputDir: join(root, ".output"),
      dev: false,
    },
  }) as unknown as HamurContext
const page = () => join(root, "app/pages/x.ts")
const spec = (patterns: string[], more: Partial<GlobSpec> = {}): GlobSpec => ({
  patterns,
  eager: false,
  query: "",
  exhaustive: false,
  ...more,
})
const listed = async (source: string) => [...source.matchAll(/^ {2}"([^"]+)":/gm)].map((found) => found[1]!)

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-glob-"))
  const files = [
    "app/pages/x.ts",
    "app/pages/a/one.ts",
    "app/pages/a/two.ts",
    "app/pages/a/skip.ts",
    "app/pages/.hidden.ts",
    "app/pages/node_modules/pkg/index.ts",
    "app/lib/util.ts",
    "app/lib/more/deep.ts",
    "app/pages/posts/a.md",
    "app/pages/posts/b.md",
    ".hamur/gen.ts",
    "outside.ts",
  ]
  for (const file of files) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), file)
  }
  await writeFile(join(root, "package.json"), JSON.stringify({ imports: { "#lib/*": "./app/lib/*" } }))
})
afterAll(() => rm(root, { recursive: true, force: true }))

test("a lazy glob lists the files sorted, by keys relative to the importer, and leaves the importer out", async () => {
  const source = await globSource(hamur(), page(), spec(["./**/*.ts"]))
  expect(await listed(source)).toEqual(["./a/one.ts", "./a/skip.ts", "./a/two.ts"])
  expect(source).toContain(`"./a/one.ts": () => import(${JSON.stringify(join(root, "app/pages/a/one.ts"))}),`)
})

test("a negative pattern excludes its files, and multiple patterns join", async () => {
  expect(await listed(await globSource(hamur(), page(), spec(["./a/*.ts", "!./a/skip.ts"])))).toEqual([
    "./a/one.ts",
    "./a/two.ts",
  ])
  expect(await listed(await globSource(hamur(), page(), spec(["./a/one.ts", "./posts/*.md"])))).toEqual([
    "./a/one.ts",
    "./posts/a.md",
    "./posts/b.md",
  ])
})

test("a root pattern keys with a leading slash, an imports pattern keeps its #lib/ key and ../ keys stay relative", async () => {
  expect(await listed(await globSource(hamur(), page(), spec(["/app/lib/*.ts"])))).toEqual(["/app/lib/util.ts"])
  expect(await listed(await globSource(hamur(), page(), spec(["#lib/**/*.ts"])))).toEqual([
    "#lib/more/deep.ts",
    "#lib/util.ts",
  ])
  expect(await listed(await globSource(hamur(), page(), spec(["../lib/*.ts"])))).toEqual(["../lib/util.ts"])
})

test("base sets what the keys are relative to", async () => {
  expect(await listed(await globSource(hamur(), page(), spec(["../lib/**/*.ts"], { base: "/app" })))).toEqual([
    "./lib/more/deep.ts",
    "./lib/util.ts",
  ])
})

test("node_modules, dot files and the build directories are skipped unless exhaustive or a pattern names node_modules", async () => {
  expect(await listed(await globSource(hamur(), page(), spec(["./**/*.ts"])))).not.toContain(
    "./node_modules/pkg/index.ts",
  )
  expect(await listed(await globSource(hamur(), page(), spec(["./**/*.ts"])))).not.toContain("./.hidden.ts")
  expect(await listed(await globSource(hamur(), page(), spec(["./node_modules/**/*.ts"])))).toEqual([
    "./node_modules/pkg/index.ts",
  ])
  expect(await listed(await globSource(hamur(), page(), spec(["./**/*.ts"], { exhaustive: true })))).toEqual([
    "./.hidden.ts",
    "./a/one.ts",
    "./a/skip.ts",
    "./a/two.ts",
    "./node_modules/pkg/index.ts",
  ])
  expect(await listed(await globSource(hamur(), page(), spec(["../../.hamur/*.ts"])))).toEqual([])
})

test("import and query pick the export and decorate every specifier; eager uses static imports", async () => {
  const lazy = await globSource(hamur(), page(), spec(["./posts/*.md"], { query: "?raw", import: "default" }))
  expect(lazy).toContain(
    `import(${JSON.stringify(`${join(root, "app/pages/posts/a.md")}?raw`)}).then((m) => m["default"])`,
  )
  const eager = await globSource(
    hamur(),
    page(),
    spec(["./posts/*.md"], { query: "?raw", import: "default", eager: true }),
  )
  expect(eager).toContain(`import * as __glob0 from ${JSON.stringify(`${join(root, "app/pages/posts/a.md")}?raw`)};`)
  expect(eager).toContain(`"./posts/b.md": __glob1["default"],`)
})

test("a glob over a library folder holds its islands from outside, and refuses another library's component from inside", async () => {
  const app = await mkdtemp(join(tmpdir(), "hamur-glob-islands-"))
  try {
    for (const file of [
      "app/pages/pick.tsx",
      "app/components/Button.tsx",
      "app/islands/solid/Counter.tsx",
      "app/islands/solid/_play.tsx",
    ]) {
      await mkdir(join(app, file, ".."), { recursive: true })
      await writeFile(join(app, file), "")
    }
    await writeFile(join(app, "package.json"), JSON.stringify({ imports: { "#app/*": "./app/*" } }))
    const context = {
      options: {
        rootDir: app,
        srcDir: join(app, "app"),
        buildDir: join(app, ".hamur"),
        outputDir: join(app, ".output"),
        framework: "react",
        layers: [],
      },
      islandLibraries: [{ name: "solid" }],
      islands: [{ name: "solid/Counter", file: join(app, "app/islands/solid/Counter.tsx"), library: "solid" }],
    } as unknown as HamurContext
    const keys = async (importer: string, pattern: string, more: Partial<GlobSpec> = {}) =>
      listed(await globSource(context, join(app, importer), spec([pattern], more)))

    expect(await keys("app/pages/pick.tsx", "#app/islands/solid/*")).toEqual(["#app/islands/solid/Counter.tsx"])
    expect(await keys("app/pages/pick.tsx", "../islands/solid/*")).toEqual(["../islands/solid/Counter.tsx"])
    expect(await keys("app/pages/pick.tsx", "../islands/solid/_*")).toEqual([])
    expect(await keys("app/pages/pick.tsx", "../islands/solid/*", { query: "?raw" })).toEqual([
      "../islands/solid/Counter.tsx",
      "../islands/solid/_play.tsx",
    ])
    expect(await keys("app/islands/solid/Counter.tsx", "./*.tsx")).toEqual(["./_play.tsx"])
    await expect(keys("app/islands/solid/Counter.tsx", "../../components/*.tsx")).rejects.toThrow(
      "app/islands/solid/Counter.tsx imports app/components/Button.tsx, a react file; a solid island imports its own folder, packages and files of no library",
    )
  } finally {
    await rm(app, { recursive: true, force: true })
  }
})

const records: GlobRecord[] = []
const rewrite = (code: string) =>
  rewriteGlobs(code, page(), false, hamur(), async (record) => (records.push(record), record.id))
afterEach(() => void (records.length = 0))

test("a call becomes the default import of its glob module, and strings and comments never match", async () => {
  const out = (await rewrite(
    `export const p = import.meta.glob<string>("./a/*.ts", { eager: true, "import": 'default' });\nconst s = 'import.meta.glob("./a/*.ts")'; // import.meta.glob("./a/*.ts")\n`,
  ))!
  expect(out).toMatch(
    new RegExp('^import __hamurGlob0 from "#hamur/glob/[0-9a-f]{8}"; export const p = __hamurGlob0;\n'),
  )
  expect(out).toContain(`'import.meta.glob("./a/*.ts")'`)
  expect(records).toHaveLength(1)
  expect(records[0]!.spec).toEqual({
    patterns: ["./a/*.ts"],
    eager: true,
    import: "default",
    query: "",
    exhaustive: false,
  })
  expect(await rewrite(`const s = "import.meta.glob('./a')"; // import.meta.glob('./a')`)).toBeUndefined()
})

test("two calls with the same arguments share one module", async () => {
  const out = (await rewrite(`const a = import.meta.glob("./a/*.ts");\nconst b = import.meta.glob(["./a/*.ts"]);`))!
  expect(out.match(/^(?:import [^;]+; )+/)![0].match(/import /g)).toHaveLength(1)
})

test("a non-literal argument fails with file:line:column", async () => {
  await expect(rewrite(`\n\nconst x = import.meta.glob(pattern);`)).rejects.toThrow(
    "app/pages/x.ts:3:28: import.meta.glob takes string literals",
  )
  await expect(rewrite(`const x = import.meta.glob(["./a/*.ts", p]);`)).rejects.toThrow(
    "app/pages/x.ts:1:41: import.meta.glob takes string literals",
  )
  await expect(rewrite("const x = import.meta.glob(`./${p}/*.ts`);")).rejects.toThrow(
    "app/pages/x.ts:1:28: import.meta.glob takes string literals",
  )
  await expect(rewrite(`const x = import.meta.glob("./a/*.ts", { eager: flag });`)).rejects.toThrow(
    "app/pages/x.ts:1:49: import.meta.glob takes string literals",
  )
})

test("a type argument nested two levels deep is transformed", async () => {
  const out = (await rewrite(`export const m = import.meta.glob<{ default: Array<Set<string>> }>("./a/*.ts");`))!
  expect(out).toMatch(/export const m = __hamurGlob0;$/)
  expect(out).not.toContain("import.meta.glob")
})

test("a call the scanner cannot read fails with file:line:column", async () => {
  await expect(rewrite(`\n\nconst x = import.meta.glob<Array<string>("./a/*.ts");`)).rejects.toThrow(
    "app/pages/x.ts:3:11: import.meta.glob: the call cannot be read",
  )
  await expect(rewrite(`const load = import.meta.glob;`)).rejects.toThrow(
    "app/pages/x.ts:1:14: import.meta.glob: the call cannot be read",
  )
})

test("a bare pattern fails and names the pattern", async () => {
  await expect(rewrite(`\n\nconst x = import.meta.glob("posts/*.md");`)).rejects.toThrow(
    `app/pages/x.ts:3:28: import.meta.glob patterns start with "./", "../", "/" or a package.json imports key (got "posts/*.md")`,
  )
  await expect(rewrite(`const x = import.meta.glob(["./a/*.ts", "!posts/x.md"]);`)).rejects.toThrow(
    `patterns start with "./", "../", "/" or a package.json imports key (got "!posts/x.md")`,
  )
})

test("an unknown option fails, and as points at query", async () => {
  await expect(rewrite(`\n\nconst x = import.meta.glob("./a/*.ts", { as: "raw" });`)).rejects.toThrow(
    `app/pages/x.ts:3:42: import.meta.glob: unknown option "as" (eager, import, query, base, exhaustive); use query: "?raw"`,
  )
  await expect(rewrite(`const x = import.meta.glob("./a/*.ts", { lazy: true });`)).rejects.toThrow(
    `import.meta.glob: unknown option "lazy" (eager, import, query, base, exhaustive)`,
  )
})

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function client(files: Record<string, string>) {
  const app = await createApp(files)
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const result = await buildClient(hamur)
  const read = (url: string) => readFile(join(app.root, ".output/public", url), "utf8")
  return { ...result, urls: hamur.chunkURLs!, read }
}

test("an eager ?raw default glob puts both texts in the client bundle under their keys", async () => {
  const { urls, read } = await client({
    "app/utils/posts/a.md": "text of post a",
    "app/utils/posts/b.md": "text of post b",
    "app/utils/list.ts": `export const posts = import.meta.glob<string>("./posts/*.md", { query: "?raw", import: "default", eager: true });\n`,
    "app/pages/index.ts": `import { posts } from "../utils/list.ts"; export default () => JSON.stringify(posts);`,
  })
  const text = (await Promise.all(Object.values(urls).map(read))).join("\n")
  expect(text).toContain("text of post a")
  expect(text).toContain("text of post b")
  expect(text).toContain(`"./posts/a.md"`)
  expect(text).toContain(`"./posts/b.md"`)
}, 60_000)

test("a lazy glob of two pages gives two client chunks, each with a chunk specifier", async () => {
  const { urls, read } = await client({
    "app/lazy/a.ts": `export default () => "marker-alpha-page";`,
    "app/lazy/b.ts": `export default () => "marker-beta-page";`,
    "app/pages/index.ts": `const pages = import.meta.glob("../lazy/*.ts");\nexport default async () => (await pages["../lazy/a.ts"]!()).default() + (await pages["../lazy/b.ts"]!()).default();`,
  })
  const chunks = await Promise.all(
    Object.entries(urls).map(async ([specifier, url]) => ({ specifier, text: await read(url) })),
  )
  const alpha = chunks.filter((chunk) => chunk.text.includes("marker-alpha-page"))
  const beta = chunks.filter((chunk) => chunk.text.includes("marker-beta-page"))
  expect(alpha).toHaveLength(1)
  expect(beta).toHaveLength(1)
  expect(alpha[0]!.specifier).not.toBe(beta[0]!.specifier)
  const all = chunks.map((chunk) => chunk.text).join("\n")
  expect(all).toContain(`__hamur_import("${alpha[0]!.specifier}",`)
  expect(all).toContain(`__hamur_import("${beta[0]!.specifier}",`)
}, 60_000)

test("one app built in two folders has the same client files", async () => {
  const files = {
    "app/lazy/a.ts": `export default () => "page a";`,
    "app/pages/index.ts": `const pages = import.meta.glob("../lazy/*.ts");\nexport default async () => (await pages["../lazy/a.ts"]!()).default();`,
  }
  const [first, second] = [await client(files), await client(files)]
  expect(second.urls).toEqual(first.urls)
}, 60_000)
