import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/migrate-next-in")
const EXPECTED = join(import.meta.dir, "fixtures/migrate-next-report.md")
const OUT = join(import.meta.dir, "fixtures/migrate-next-out")
const SUMMARY = "hamur migrate next: 29 uses in 9 files: 5 same, 18 manual, 6 none"
const made: string[] = []

async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-next-"))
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

test("hamur migrate next writes tests/fixtures/migrate-next-report.md byte for byte and nothing else", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out, err } = await hamur("migrate", "next", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out).toEqual([SUMMARY, "Wrote hamur-migration.md"])
  const report = await readFile(join(dir, "hamur-migration.md"), "utf8")
  expect(report).toBe(await readFile(EXPECTED, "utf8"))
  expect(report).toContain("| `app/**/page.*` | `app/pages/blog/[slug].tsx` |")
  expect(report).toContain("| `next/image` | `Img` (`@hamur/image/react`) |")
  const after = await contents(dir, true)
  delete after["hamur-migration.md"]
  expect(after).toEqual(before)
})

test("an app that is not Next fails with exit 1 and names next.config.*", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-migrate-next-empty-"))
  made.push(empty)
  const { code, err } = await hamur("migrate", "next", empty)
  expect(code).toBe(1)
  expect(err[0]).toStartWith(
    `error: HAMUR_E0201 ${empty} has no next.config.* and no "next" in package.json; is it a Next.js app?;`,
  )
  expect(await readdir(empty)).toEqual([])
})

test("--write on a copy of migrate-next-in gives tests/fixtures/migrate-next-out byte for byte, and leaves the App Router as it was", async () => {
  const dir = await copy()
  const { code, out, err } = await hamur("migrate", "next", dir, "--write")
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out).toEqual([SUMMARY, "Rewrote 5 files, moved 3; 20 uses are left to do (hamur-migration.md)"])
  const written = await contents(dir)
  expect(written).toEqual(await contents(OUT))
  const input = await contents(FIXTURE)
  for (const path of Object.keys(input).filter((path) => path.startsWith("app/") || path === "middleware.ts"))
    expect(written[path]).toBe(input[path]!)
})

test("--write --dry-run prints a unified diff and writes nothing", async () => {
  const dir = await copy()
  const before = await contents(dir, true)
  const { code, out } = await hamur("migrate", "next", dir, "--write", "--dry-run")
  expect(code).toBe(0)
  expect(out).toEqual(
    expect.arrayContaining([
      "--- pages/index.tsx",
      "+++ app/pages/index.tsx",
      '-import Head from "next/head";',
      "--- /dev/null",
      "+++ server/index.ts",
      '+export { loadPostsId } from "./pages/posts/[id].ts";',
    ]),
  )
  expect(out.slice(-2)).toEqual([`would ${SUMMARY}`, "would rewrite 5 files, move 3; 20 uses are left to do"])
  expect(await contents(dir, true)).toEqual(before)
})

test("the migrated copy builds, /posts/1 shows its loader data, and Next's notFound and redirect answer 404 and 308", async () => {
  const app = await buildFixture("migrate-next-in", {
    framework: "react",
    prepare: async (root) => {
      const { code, err } = await hamur("migrate", "next", root, "--write")
      expect([code, err]).toEqual([0, []])
      // What the report leaves to the user before a build: the config written, and the App Router files moved by hand.
      await writeFile(join(root, "hamur.config.ts"), 'export default { framework: "react" };\n')
      await rm(join(root, "app/blog"), { recursive: true })
    },
  })
  try {
    const page = await app.fetch("/posts/1", { headers: { accept: "text/html" } })
    expect(page.status).toBe(200)
    expect(await page.text()).toContain("Post 1, read by getServerSideProps")
    expect((await app.fetch("/posts/0", { headers: { accept: "text/html" } })).status).toBe(404)
    const moved = await app.fetch("/posts/old", { headers: { accept: "text/html" }, redirect: "manual" })
    expect(moved.status).toBe(308)
    expect(moved.headers.get("location")).toEndWith("/posts/1")
  } finally {
    await app.close()
  }
}, 120_000)
