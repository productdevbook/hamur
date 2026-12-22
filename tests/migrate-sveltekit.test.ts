import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/migrate-sveltekit-in")
const OUT = join(import.meta.dir, "fixtures/migrate-sveltekit-out")
const SUMMARY = /^hamur migrate sveltekit: \d+ uses in 11 files: \d+ same, \d+ manual, \d+ none$/
const made: string[] = []

async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-sveltekit-"))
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

test("hamur migrate sveltekit writes hamur-migration.md and nothing else", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out, err } = await hamur("migrate", "sveltekit", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out[0]).toMatch(SUMMARY)
  expect(out.slice(1)).toEqual(["Wrote hamur-migration.md"])
  const report = await readFile(join(dir, "hamur-migration.md"), "utf8")
  expect(report).toStartWith("# Migration report: SvelteKit\n")
  for (const row of [
    "| `src/routes/**/+page.svelte` | `app/pages/blog/[slug].svelte` | manual | `src/routes/blog/[slug]/+page.svelte:1` | yes |",
    "| `src/routes/**/+page.server.*` | `reads` in the page, naming a `GET` handler | manual | `src/routes/blog/[slug]/+page.server.ts:1` | yes |",
    "| `src/routes/**/+server.*` | `defineHandler({ route, raw: true })` | manual | `src/routes/api/hello/+server.ts:1` | yes |",
    "| `src/routes/+layout.svelte` | `app/layouts/default.svelte` | manual | `src/routes/+layout.svelte:1` | yes |",
    "| `goto` | `navigateTo` (`@hamur/adapter-svelte`) | manual | `src/routes/blog/[slug]/+page.svelte:2` | yes |",
    "| `actions` | `defineHandler` (`hamur/server`) | manual | `src/routes/contact/+page.server.ts:4` | no |",
    "| `src/hooks.server.*` | `defineServer({ middleware })` | manual | `src/hooks.server.ts:1` | no |",
  ]) {
    expect(report).toContain(row)
  }
  const after = await contents(dir, true)
  delete after["hamur-migration.md"]
  expect(after).toEqual(before)
})

test("an app that is not SvelteKit fails with exit 1 and names svelte.config.*", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-migrate-sveltekit-empty-"))
  made.push(empty)
  const { code, err } = await hamur("migrate", "sveltekit", empty)
  expect(code).toBe(1)
  expect(err[0]).toStartWith(
    `error: HAMUR_E0201 ${empty} has no svelte.config.* and no "@sveltejs/kit" in package.json; is it a SvelteKit app?\n`,
  )
  expect(await readdir(empty)).toEqual([])
})

test("--write on a copy of migrate-sveltekit-in gives tests/fixtures/migrate-sveltekit-out byte for byte, and leaves the SvelteKit files it does not map", async () => {
  const dir = await copy()
  const { code, out, err } = await hamur("migrate", "sveltekit", dir, "--write")
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out[0]).toMatch(SUMMARY)
  expect(out[1]).toMatch(/^Rewrote 4 files, moved 5; \d+ uses are left to do \(hamur-migration\.md\)$/)
  const written = await contents(dir)
  expect(written["hamur-migration.md"]).toContain("| done |")
  delete written["hamur-migration.md"]
  expect(written).toEqual(await contents(OUT))
})

test("--write --dry-run prints a unified diff and writes nothing", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out } = await hamur("migrate", "sveltekit", dir, "--write", "--dry-run")
  expect(code).toBe(0)
  expect(out).toEqual(
    expect.arrayContaining([
      "--- src/routes/blog/[slug]/+page.svelte",
      "+++ app/pages/blog/[slug].svelte",
      '-  import { goto } from "$app/navigation";',
      "--- /dev/null",
      "+++ server/index.ts",
      '+export { loadBlogSlug } from "./pages/blog/[slug].ts";',
    ]),
  )
  expect(out.at(-2)).toMatch(/^would hamur migrate sveltekit: /)
  expect(out.at(-1)).toMatch(/^would rewrite 4 files, move 5; \d+ uses are left to do$/)
  expect(await contents(dir, true)).toEqual(before)
})

test("the migrated copy builds, and /, /about, /blog/hello and the endpoint answer", async () => {
  const app = await buildFixture("migrate-sveltekit-in", {
    framework: "svelte",
    prepare: async (root) => {
      const { code, err } = await hamur("migrate", "sveltekit", root, "--write")
      expect([code, err]).toEqual([0, []])
      // What the report leaves to the user before a build: the config written, and the page's `data` prop read with `useData(reads)`.
      await writeFile(
        join(root, "hamur.config.ts"),
        'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({ framework: "svelte" }));\n',
      )
      await writeFile(
        join(root, "app/pages/blog/[slug].svelte"),
        (await readFile(join(root, "app/pages/blog/[slug].svelte"), "utf8"))
          .replace("import { navigateTo }", "import { navigateTo, useData }")
          .replace("let { data } = $props();", "const data = useData(reads);")
          .replaceAll("{data.", "{data.value.blogSlug."),
      )
    },
  })
  try {
    const home = await app.fetch("/", { headers: { accept: "text/html" } })
    expect(home.status).toBe(200)
    const html = await home.text()
    expect(html).toContain("Welcome to the SvelteKit app")
    expect(html).toContain('<a href="/about">About</a>')
    const about = await app.fetch("/about", { headers: { accept: "text/html" } })
    expect(about.status).toBe(200)
    expect(await about.text()).toContain("A page with no data")
    const post = await app.fetch("/blog/hello", { headers: { accept: "text/html" } })
    expect(post.status).toBe(200)
    const body = await post.text()
    expect(body).toContain("Post hello")
    expect(body).toContain("read by load")
    expect(await app.json("/api/hello")).toEqual({ greeting: "hello from the endpoint" })
  } finally {
    await app.close()
  }
}, 120_000)
