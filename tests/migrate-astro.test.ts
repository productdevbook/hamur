import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/migrate-astro-in")
const OUT = join(import.meta.dir, "fixtures/migrate-astro-out")
const SUMMARY = /^hamur migrate astro: \d+ uses in 10 files: \d+ same, \d+ manual, \d+ none$/
const made: string[] = []

async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-astro-"))
  made.push(dir)
  await cp(FIXTURE, dir, { recursive: true })
  return dir
}

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

/** Every file below `dir` with its bytes; with `mtime`, its mtime too. */
async function contents(dir: string, mtime = false): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const path of (await readdir(dir, { recursive: true })).sort()) {
    const info = await stat(join(dir, path))
    if (info.isFile())
      files[path.split("\\").join("/")] = `${mtime ? `${info.mtimeMs} ` : ""}${await readFile(join(dir, path), "utf8")}`
  }
  return files
}

async function hamur(...args: string[]): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = []
  const err: string[] = []
  const io: Io = { out: (line) => out.push(line), err: (line) => err.push(line) }
  return { code: await run(args, io), out, err }
}

test("hamur migrate astro writes hamur-migration.md and nothing else", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out, err } = await hamur("migrate", "astro", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out[0]).toMatch(SUMMARY)
  expect(out.slice(1)).toEqual(["Wrote hamur-migration.md"])
  const report = await readFile(join(dir, "hamur-migration.md"), "utf8")
  expect(report).toStartWith("# Migration report: Astro\n")
  for (const row of [
    "| `src/pages/**/*.ts` | `defineHandler({ route, method, raw: true })` | manual | `src/pages/api/hello.ts:1` | yes |",
    "| `src/pages/**/*.astro` | `app/pages/**` | manual | `src/pages/blog/[slug].astro:1` | no |",
    "| `src/layouts/**` | `app/layouts/<name>.<ext>` | manual | `src/layouts/Base.astro:1` | no |",
    "| `Astro.params` | `useRoute().params` | manual | `src/pages/blog/[slug].astro:9` | no |",
    "| `Astro.props` | `meta.props` | manual | `src/layouts/Base.astro:2` | no |",
    "| `getStaticPaths` | `entries` | manual | `src/pages/blog/[slug].astro:5` | no |",
    '| `client:visible` | `on="visible"` | manual | `src/pages/blog/[slug].astro:13` | no |',
    "| `astro:middleware` | `defineMiddleware` (`hamur/server`) | manual | `src/middleware.ts:1` | no |",
    "| `site` | `site.url` | manual | `astro.config.mjs:4` | no |",
  ]) {
    expect(report).toContain(row)
  }
  const after = await contents(dir, true)
  delete after["hamur-migration.md"]
  expect(after).toEqual(before)
})

test("an app that is not Astro fails with exit 1 and names astro.config.*", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-migrate-astro-empty-"))
  made.push(empty)
  const { code, err } = await hamur("migrate", "astro", empty)
  expect(code).toBe(1)
  expect(err[0]).toStartWith(
    `error: HAMUR_E0201 ${empty} has no astro.config.* and no "astro" in package.json; is it an Astro app?\n`,
  )
  expect(await readdir(empty)).toEqual([])
})

test("--write on a copy of migrate-astro-in gives tests/fixtures/migrate-astro-out byte for byte, and leaves every .astro file", async () => {
  const dir = await copy()
  const { code, out, err } = await hamur("migrate", "astro", dir, "--write")
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out[0]).toMatch(SUMMARY)
  expect(out[1]).toMatch(/^Rewrote 3 files, moved 0; \d+ uses are left to do \(hamur-migration\.md\)$/)
  const written = await contents(dir)
  expect(written["hamur-migration.md"]).toContain("| done |")
  delete written["hamur-migration.md"]
  expect(written).toEqual(await contents(OUT))
})

test("--write --dry-run prints a unified diff and writes nothing", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out } = await hamur("migrate", "astro", dir, "--write", "--dry-run")
  expect(code).toBe(0)
  expect(out).toEqual(
    expect.arrayContaining([
      "--- /dev/null",
      "+++ server/index.ts",
      '+export { getApiHello } from "./routes/api/hello.ts";',
      "+++ server/routes/api/items/[id].ts",
    ]),
  )
  expect(out.at(-2)).toMatch(/^would hamur migrate astro: /)
  expect(out.at(-1)).toMatch(/^would rewrite 3 files, move 0; \d+ uses are left to do$/)
  expect(await contents(dir, true)).toEqual(before)
})

test("the migrated copy builds, and each migrated endpoint answers the JSON of expected/", async () => {
  const app = await buildFixture("migrate-astro-in", {
    framework: "html",
    prepare: async (root) => {
      const { code, err } = await hamur("migrate", "astro", root, "--write")
      expect([code, err]).toEqual([0, []])
      // What the report leaves to the user before a build: the config written, and a page in place of the .astro one.
      await writeFile(
        join(root, "hamur.config.ts"),
        'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({ framework: "html" }));\n',
      )
      await mkdir(join(root, "app/pages"), { recursive: true })
      await writeFile(
        join(root, "app/pages/index.ts"),
        "export default function Home(): string {\n  return `<h1>Welcome to the Astro app</h1>`;\n}\n",
      )
    },
  })
  try {
    expect(await app.json("/api/hello")).toEqual(
      JSON.parse(await readFile(join(FIXTURE, "expected/api/hello.json"), "utf8")),
    )
    expect(await app.json("/api/items/7")).toEqual(
      JSON.parse(await readFile(join(FIXTURE, "expected/api/items/7.json"), "utf8")),
    )
    const posted = await app.fetch("/api/items/7", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "pen" }),
    })
    expect(posted.status).toBe(200)
    expect(await posted.json()).toEqual(
      JSON.parse(await readFile(join(FIXTURE, "expected/api/items/7.post.json"), "utf8")),
    )
    expect(await app.html("/")).toContain("Welcome to the Astro app")
  } finally {
    await app.close()
  }
}, 120_000)
