import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { loadConfig } from "../packages/hamur/src/config/load.ts"
import { buildFixture, linkPackages } from "./utils/app.ts"

const IN = join(import.meta.dir, "fixtures/migrate-config-in")
const OUT = join(import.meta.dir, "fixtures/migrate-config-out")
const made: string[] = []

async function copy(from: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-config-"))
  made.push(dir)
  await cp(from, dir, { recursive: true })
  return dir
}

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function contents(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const path of (await readdir(dir, { recursive: true })).sort())
    if ((await stat(join(dir, path))).isFile())
      files[path.split("\\").join("/")] = await readFile(join(dir, path), "utf8")
  return files
}

async function hamur(...args: string[]): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = []
  const err: string[] = []
  const io: Io = { out: (line) => out.push(line), err: (line) => err.push(line) }
  return { code: await run(args, io), out, err }
}

test("without --write it prints the diffs and changes nothing", async () => {
  const dir = await copy(IN)
  const before = await contents(dir)
  const { code, out, err } = await hamur("migrate", "config", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out.join("\n")).toContain(
    "+\tuse: [\n+\t\tbase(),\n+\t\ttheme(),\n+\t\tseo({\n+\t\t\trobots: false,\n+\t\t}),\n+\t],",
  )
  expect(out.at(-1)).toBe("Would rewrite 2 of 2 configs, create 1")
  expect(await contents(dir)).toEqual(before)
})

test("--write leaves tests/fixtures/migrate-config-out, the layer of a folder with no config created", async () => {
  const dir = await copy(IN)
  const { code, out, err } = await hamur("migrate", "config", dir, "--write")
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out.at(-1)).toBe("Rewrote 2 of 2 configs, created 1")
  expect(await contents(dir)).toEqual(await contents(OUT))
})

test("a second run changes nothing", async () => {
  const dir = await copy(OUT)
  const { code, out } = await hamur("migrate", "config", dir, "--write")
  expect(code).toBe(0)
  expect(out).toEqual(["Rewrote 0 of 3 configs"])
})

test("a form it cannot rewrite is a row with its file and line, and the rest is rewritten", async () => {
  const dir = await copy(IN)
  await mkdir(join(dir, "other"))
  await writeFile(join(dir, "other/hamur.config.ts"), 'export default makeConfig({ modules: ["@hamur/seo"] })\n')
  const { code, out } = await hamur("migrate", "config", dir, "--write")
  expect(code).toBe(0)
  expect(out).toEqual([
    "other/hamur.config.ts:1 hamur.config.ts has no export default defineConfig(() => ({ … })); rewrite it by hand",
    "Rewrote 2 of 3 configs, created 1; 1 to rewrite by hand",
  ])
  expect(await readFile(join(dir, "other/hamur.config.ts"), "utf8")).toBe(
    'export default makeConfig({ modules: ["@hamur/seo"] })\n',
  )
})

test("the agent format counts a row as a warning and puts the result on the verdict line", async () => {
  const dir = await copy(IN)
  await mkdir(join(dir, "other"))
  await writeFile(join(dir, "other/hamur.config.ts"), 'export default makeConfig({ modules: ["@hamur/seo"] })\n')
  const { code, out } = await hamur("migrate", "config", dir, "--write", "--format", "agent")
  expect(code).toBe(0)
  expect(out).toEqual([
    "hamur migrate: ok. 1 warning. Rewrote 2 of 3 configs, created 1; 1 to rewrite by hand.",
    "warning other/hamur.config.ts:1 hamur.config.ts has no export default defineConfig(() => ({ … })); rewrite it by hand.",
  ])
})

async function migrated(): Promise<string> {
  const dir = await copy(IN)
  expect((await hamur("migrate", "config", dir, "--write")).code).toBe(0)
  await linkPackages(dir)
  return dir
}

async function withNodeEnv<T>(value: string | undefined, run: () => Promise<T>): Promise<T> {
  const previous = process.env.NODE_ENV
  if (value === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = value
  try {
    return await run()
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
}

test("$production still applies to a build of any mode: --mode staging keeps app.scripts false", async () => {
  const dir = await migrated()
  const config = await withNodeEnv("production", () => loadConfig({ rootDir: dir, mode: "staging" }))
  expect(config.app.scripts).toBe(false)
  expect(config.app.baseURL).toBe("/")
  expect(config.build.assetsInclude).toEqual([])
})

test("$development still applies under dev but not under NODE_ENV=test, as hamur/test loads", async () => {
  const dir = await migrated()
  const tested = await withNodeEnv("test", () => loadConfig({ rootDir: dir, dev: true }))
  expect(tested.app.baseURL).toBe("/")
  expect(tested.app.scripts).not.toBe(false)
  const dev = await withNodeEnv(undefined, () => loadConfig({ rootDir: dir, dev: true }))
  expect(dev.app.baseURL).toBe("/dev/")
  expect(dev.app.scripts).not.toBe(false)
  expect(dev.build.assetsInclude).toEqual(["glb"])
})

test("the rewritten app builds and / answers 200, with the layer's page and title", async () => {
  const app = await buildFixture("migrate-config-out")
  try {
    const response = await app.fetch("/", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>Migrated</h1>")
    expect((await app.fetch("/theme", { headers: { accept: "text/html" } })).status).toBe(200)
  } finally {
    await app.close()
  }
}, 120_000)
