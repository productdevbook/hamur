import { afterEach, expect, test } from "bun:test"
import { chmod, mkdir, readdir, rm, symlink, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink, setBuildLogLevel } from "../log/index.ts"
import { build } from "./build.ts"
import { buildCacheDir, buildCacheKeyParts, canonical, openBuildCache, pruneBuildCache } from "./build-cache.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const RESTORED = /^Build cache: restored the client and server build/

const files = {
  "app/pages/index.ts": `import { label } from "@acme/ui";\nexport default () => "<h1>" + label + " " + import.meta.env.TITLE + "</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "packages/ui/package.json": JSON.stringify({ name: "@acme/ui", type: "module", exports: "./index.ts" }),
  "packages/ui/index.ts": `export const label = "one";`,
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ TITLE: { public: true, static: true } });\n`,
  ".env": "TITLE=first\n",
}

async function app(cache = true) {
  const created = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: ${cache} } }));`,
  )
  await mkdir(join(created.root, "node_modules/@acme"), { recursive: true })
  await symlink(join(created.root, "packages/ui"), join(created.root, "node_modules/@acme/ui"))
  apps.push(created)
  return created
}

async function run(root: string, force = false) {
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  const level = setBuildLogLevel("debug")
  const started = performance.now()
  try {
    await build(await createContext({ rootDir: root, dotenv: ".env" }), { force })
  } finally {
    setBuildLogLevel(level)
    remove()
  }
  const miss = lines.find((line) => line.startsWith("Build cache: miss, "))
  return {
    restored: lines.some((line) => RESTORED.test(line)),
    miss: miss?.slice("Build cache: miss, ".length),
    ms: Math.round(performance.now() - started),
  }
}

async function publicFiles(root: string): Promise<Record<string, string>> {
  const dir = join(root, ".output/public")
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const names = entries.map((entry) => relative(dir, join(entry.parentPath, entry.name))).toSorted()
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        new Bun.CryptoHasher("sha256").update(await Bun.file(join(dir, name)).bytes()).digest("hex"),
      ]),
    ),
  )
}

const sha256Of = (parts: Record<string, string>) =>
  new Bun.CryptoHasher("sha256").update(canonical(parts)).digest("hex")

const expectHit = (result: { restored: boolean; miss?: string }) =>
  expect(result.restored, `missed: ${result.miss}`).toBe(true)

const cacheDirOf = (root: string) => buildCacheDir(join(root, "node_modules/.cache/hamur"))
const archives = async (root: string) =>
  (await readdir(cacheDirOf(root)).catch((): string[] => [])).filter((name) => name.endsWith(".tar")).toSorted()

test("an edit or a new file during a build leaves no archive under the original inputs", async () => {
  const { root } = await app()
  const context = await createContext({ rootDir: root, dotenv: ".env" })
  const file = join(root, "app/pages/about.ts")
  const output = join(context.options.outputDir, "public")
  await mkdir(output, { recursive: true })
  await writeFile(join(output, "about.html"), "changed")
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  const level = setBuildLogLevel("debug")
  try {
    const beforeEdit = await openBuildCache(context)
    await writeFile(file, 'export default () => "changed"')
    await beforeEdit.store([], null)
    await writeFile(file, files["app/pages/about.ts"])
    expect((await (await openBuildCache(context)).restore()).restored).toBe(false)
    const beforeAddition = await openBuildCache(context)
    await writeFile(join(root, "app/pages/new.ts"), "export default () => null")
    await beforeAddition.store([], null)
    expect(await archives(root)).toEqual([])
    expect(lines.filter((line) => line.startsWith("Build cache: inputs changed"))).toHaveLength(2)
  } finally {
    setBuildLogLevel(level)
    remove()
  }
})

test("a second build with no change restores the archive and writes a byte-identical .output/public", async () => {
  const { root } = await app()
  const cold = await run(root)
  expect(cold.restored).toBe(false)
  const before = await publicFiles(root)
  expect(Object.keys(before)).toContain("index.html")
  const [archive] = await archives(root)
  expect(archive).toMatch(/^[0-9a-f]{64}\.tar$/)
  const stored = await Bun.file(join(cacheDirOf(root), archive!.replace(/\.tar$/, ".inputs.json"))).json()
  expect(stored.files).toContain("app/pages/about.ts")
  expect(Object.keys(stored.inputs).some((name) => name.endsWith("packages/ui/index.ts"))).toBe(true)

  const hit = await run(root)
  expect(hit.restored, `missed: ${hit.miss}`).toBe(true)
  expect(await publicFiles(root)).toEqual(before)
  expect(await Bun.file(join(root, ".output/public/index.html")).text()).toContain("<h1>one first</h1>")
  expect(await archives(root)).toEqual([archive!])
  console.log(`build: ${cold.ms} ms cold, ${hit.ms} ms with a cache hit`)
}, 120_000)

test("changing a page, a workspace package file, a static env value, or adding or deleting a file under srcDir misses", async () => {
  const { root, write } = await app()
  await run(root)
  expectHit(await run(root))

  const changes: Array<[string, () => Promise<void>, string]> = [
    ["a page", () => write("app/pages/about.ts", `export default () => "<h1>about us</h1>";`), "about/index.html"],
    ["a workspace package file", () => write("packages/ui/index.ts", `export const label = "two";`), "index.html"],
    ["a static .env value", () => write(".env", "TITLE=second\n"), "index.html"],
    ["a new file under srcDir", () => write("app/utils/unused.ts", "export const unused = 1;\n"), "index.html"],
    ["a deleted file under srcDir", () => rm(join(root, "app/utils/unused.ts")), "index.html"],
  ]
  for (const [what, change] of changes) {
    await change()
    const missed = await run(root)
    expect({ what, restored: missed.restored }).toEqual({ what, restored: false })
    expect(missed.miss).toBeDefined()
  }
  // Bun keeps a server chunk imported earlier in this process, so the rebuild shows in the client chunks, not in the prerendered page
  const client = await Array.fromAsync(
    new Bun.Glob("_hamur/*.js").scan({ cwd: join(root, ".output/public"), absolute: true }),
  )
  const texts = await Promise.all(client.map((file) => Bun.file(file).text()))
  for (const text of ["about us", '"two"', "second"])
    expect({ text, found: texts.some((chunk) => chunk.includes(text)) }).toEqual({ text, found: true })
  expectHit(await run(root))
}, 120_000)

test("a file edited, added or deleted in an addWatchDir directory misses, inside and outside the app; a linked folder there does not", async () => {
  const outside = await createApp({ "docs/a.md": "one", "linked/b.md": "one" })
  apps.push(outside)
  const docs = join(outside.root, "docs")
  await symlink(join(outside.root, "linked"), join(docs, "linked"))
  const created = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, "notes/a.md": "one", ".env": "" },
    `import { defineConfig } from ${DEFINE_CONFIG}
import { addWatchDir, defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))}
const module = defineModule({ meta: { name: "docs" }, setup() { addWatchDir(${JSON.stringify(docs)}); addWatchDir("notes") } })
export default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: true }, use: [module()] }))`,
  )
  apps.push(created)
  await run(created.root)
  expectHit(await run(created.root))
  for (const dir of [docs, join(created.root, "notes")]) {
    const changes: Array<[() => Promise<void>, RegExp]> = [
      [() => writeFile(join(dir, "a.md"), "two"), /a\.md changed$/],
      [() => writeFile(join(dir, "new.md"), "new"), /new\.md was added$/],
      [() => rm(join(dir, "new.md")), /new\.md was removed$/],
    ]
    for (const [change, reason] of changes) {
      await change()
      const missed = await run(created.root)
      expect(missed.restored).toBe(false)
      expect(missed.miss).toMatch(reason)
      expectHit(await run(created.root))
    }
  }
}, 120_000)

/** An app whose module calls `addWatchDir(dir, { files })`. */
async function appWatching(dir: string, files?: string[]) {
  const created = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ".env": "" },
    `import { defineConfig } from ${DEFINE_CONFIG}
import { addWatchDir, defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))}
const module = defineModule({ meta: { name: "docs" }, setup() { addWatchDir(${JSON.stringify(dir)}, ${JSON.stringify({ files })}) } })
export default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: true }, use: [module()] }))`,
  )
  apps.push(created)
  return created.root
}

test("with files, only what the globs match is an input, also beside links that lead back; a link to another folder misses", async () => {
  const repo = await createApp({
    "a.md": "one",
    "skip.md": "one",
    "guide/b.md": "one",
    "v1/c.md": "one",
    "v2/c.md": "two",
    "other/big.bin": "one",
    "node_modules/kit/a.md": "one",
  })
  apps.push(repo)
  await symlink(repo.root, join(repo.root, "node_modules/self"))
  await symlink(repo.root, join(repo.root, "guide/loop"))
  await symlink("v1", join(repo.root, "current"))
  const root = await appWatching(repo.root, ["*.md", "guide/**/*.md", "current/*.md", "v?/*.md", "!skip.md"])
  await run(root)
  expectHit(await run(root))
  for (const name of ["skip.md", "other/big.bin", "other/new.md", "node_modules/kit/a.md"])
    await repo.write(name, "two")
  expectHit(await run(root))
  for (const name of ["a.md", "guide/b.md"]) {
    await repo.write(name, "two")
    expect((await run(root)).miss).toEndWith(`${name} changed`)
    expectHit(await run(root))
  }
  await rm(join(repo.root, "current"))
  await symlink("v2", join(repo.root, "current"))
  expect((await run(root)).miss).toEndWith("current changed")
}, 120_000)

const CANNOT_LOCK = process.platform === "win32" || process.getuid?.() === 0

test.skipIf(CANNOT_LOCK)(
  "a folder that cannot be read is a miss, not an empty folder",
  async () => {
    const docs = await createApp({ "guide/a.md": "one" })
    apps.push(docs)
    const root = await appWatching(docs.root)
    await run(root)
    expectHit(await run(root))
    const guide = join(docs.root, "guide")
    await chmod(guide, 0)
    try {
      expect((await run(root)).miss).toEndWith("guide could not be read (EACCES)")
      expect((await run(root)).restored).toBe(false)
    } finally {
      await chmod(guide, 0o755)
    }
  },
  120_000,
)

test("a directory named inside the build directory is an input", async () => {
  const root = await appWatching(".hamur/api", ["*.md"])
  const file = join(root, ".hamur/api/a.md")
  await mkdir(join(root, ".hamur/api"), { recursive: true })
  await writeFile(file, "one")
  await run(root)
  await mkdir(join(root, ".hamur/api"), { recursive: true })
  await writeFile(file, "two")
  expect((await run(root)).restored).toBe(false)
}, 120_000)

test("hamur build --force empties <cacheDir>/build/, with build.cache on or off", async () => {
  const { root } = await app()
  await run(root)
  expectHit(await run(root))
  await writeFile(join(cacheDirOf(root), "stale.txt"), "x")
  const forced = await run(root, true)
  expect(forced.restored).toBe(false)
  expect(
    (await readdir(cacheDirOf(root))).filter((name) => name.endsWith(".tar") || name === "stale.txt"),
  ).toHaveLength(1)
  expect(await Bun.file(join(cacheDirOf(root), "stale.txt")).exists()).toBe(false)

  const off = await app(false)
  await mkdir(cacheDirOf(off.root), { recursive: true })
  await writeFile(join(cacheDirOf(off.root), "old.tar"), "x")
  await run(off.root, true)
  expect(await archives(off.root)).toEqual([])
}, 120_000)

test("only the 10 newest archives are kept", async () => {
  const { root } = await app()
  const dir = cacheDirOf(root)
  await mkdir(dir, { recursive: true })
  for (let index = 0; index < 12; index++) {
    const name = `old${String(index).padStart(2, "0")}`
    await writeFile(join(dir, `${name}.tar`), "x")
    await writeFile(join(dir, `${name}.inputs.json`), "{}")
    const at = new Date(Date.UTC(2026, 0, 1 + index))
    await utimes(join(dir, `${name}.tar`), at, at)
  }
  await run(root)
  const kept = await archives(root)
  expect(kept).toHaveLength(10)
  expect(kept.filter((name) => !name.startsWith("old"))).toHaveLength(1)
  expect(kept.filter((name) => name.startsWith("old"))).toEqual([
    "old03.tar",
    "old04.tar",
    "old05.tar",
    "old06.tar",
    "old07.tar",
    "old08.tar",
    "old09.tar",
    "old10.tar",
    "old11.tar",
  ])
  expect(await Bun.file(join(dir, "old02.inputs.json")).exists()).toBe(false)
  expect(await Bun.file(join(dir, "old03.inputs.json")).exists()).toBe(true)
}, 120_000)

test("pruneBuildCache drops an index whose archive is gone", async () => {
  const { root } = await app()
  const dir = cacheDirOf(root)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "a.tar"), "x")
  await writeFile(join(dir, "a.inputs.json"), "{}")
  await writeFile(join(dir, "b.inputs.json"), "{}")
  await pruneBuildCache(dir)
  expect((await readdir(dir)).toSorted()).toEqual(["a.inputs.json", "a.tar"])
})

test("canonical sorts keys and reads functions, RegExps and toJSON values", () => {
  expect(canonical({ b: 1, a: [true, null] })).toBe(canonical({ a: [true, null], b: 1 }))
  expect(canonical({ f: () => 1 })).not.toBe(canonical({ f: () => 2 }))
  expect(canonical({ r: /a/ })).not.toBe(canonical({ r: /b/ }))
  expect(canonical(new URL("https://a.example"))).not.toBe(canonical(new URL("https://b.example")))
  const cyclic: Record<string, unknown> = {}
  cyclic.self = cyclic
  expect(canonical(cyclic)).toBe(`{"self":cycle}`)
})

test("canonical writes a path under rootDir apart from any string and keeps one outside it", () => {
  expect(canonical({ dir: "/work/a/app/.output", root: "/work/a/app" }, "/work/a/app")).toBe(
    `{"dir":root:"/.output","root":root:""}`,
  )
  expect(canonical("<rootDir>/data", "/work/a/app")).not.toBe(canonical("/work/a/app/data", "/work/a/app"))
  expect(canonical('root:"/data"', "/work/a/app")).not.toBe(canonical("/work/a/app/data", "/work/a/app"))
  expect(canonical("/work/a/app-other/x", "/work/a/app")).toBe(`"/work/a/app-other/x"`)
})

test("one app in two directories has one key; a config path outside rootDir that differs gives another", async () => {
  const keyOf = async (config: string) => {
    const created = await createApp(files, config)
    apps.push(created)
    return sha256Of(await buildCacheKeyParts(await createContext({ rootDir: created.root, dotenv: ".env" })))
  }
  const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: true } }));`
  expect(await keyOf(config)).toBe(await keyOf(config))
  const outside = (dir: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", build: { cache: true }, cacheDir: ${JSON.stringify(join(tmpdir(), dir))} }));`
  expect(await keyOf(outside("hamur-cache-a"))).not.toBe(await keyOf(outside("hamur-cache-b")))
})

test("an output that holds its build directory restores only there; one that holds no path restores in another directory", async () => {
  const shared = join(tmpdir(), `hamur-shared-cache-${process.pid}-${Date.now()}`)
  const pages = { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ".env": "" }
  const appIn = async (place: string) => {
    const created = await createApp(
      pages,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", cacheDir: ${JSON.stringify(shared)}, build: { cache: true }, runtimeConfig: { public: { place: ${place} } } }));`,
    )
    apps.push(created)
    return created.root
  }
  try {
    const plain = [await appIn(`"here"`), await appIn(`"here"`)]
    expect((await run(plain[0]!)).restored).toBe(false)
    expectHit(await run(plain[1]!))

    const held = [await appIn(`import.meta.dir + "/data"`), await appIn(`import.meta.dir + "/data"`)]
    expect((await run(held[0]!)).restored).toBe(false)
    const other = await run(held[1]!)
    expect(other.restored).toBe(false)
    expect(other.miss).toStartWith("the stored output holds its build directory ")
    expectHit(await run(held[1]!))
  } finally {
    await rm(shared, { recursive: true, force: true })
  }
}, 240_000)

test("a changed asset and a new file of a pattern outside the listed directories miss", async () => {
  const { root, write } = await app()
  await write("brand/logo.png", "one")
  await write("brand/icons/a.png", "a")
  await write("data/posts/a.ts", "export default 1;")
  await write(
    "app/pages/brand.ts",
    [
      'const name: string = "a"',
      'const posts = import.meta.glob("../../data/posts/*.ts", { eager: true })',
      'const logo = new URL("../../brand/logo.png", import.meta.url).pathname',
      "const icon = new URL(`../../brand/icons/${name}.png`, import.meta.url).pathname",
      'export default () => "<p>" + logo + icon + Object.keys(posts).length + "</p>"',
    ].join("\n"),
  )
  await run(root)
  expectHit(await run(root))

  const changes: Array<[string, string, string]> = [
    ["brand/logo.png", "two", "the input brand/logo.png changed"],
    ["brand/icons/b.png", "b", "brand/icons/b.png was added"],
    ["data/posts/b.ts", "export default 2;", "data/posts/b.ts was added"],
  ]
  for (const [path, content, miss] of changes) {
    await write(path, content)
    expect((await run(root)).miss).toBe(miss)
    expectHit(await run(root))
  }
}, 120_000)
