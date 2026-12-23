import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/migrate-qwik-city-in")
const SUMMARY = /^hamur migrate qwik-city: \d+ uses in 20 files: \d+ same, \d+ manual, \d+ none$/
const made: string[] = []

async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-qwik-city-"))
  made.push(dir)
  await cp(FIXTURE, dir, { recursive: true })
  return dir
}

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function contents(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const path of (await readdir(dir, { recursive: true })).sort()) {
    const info = await stat(join(dir, path))
    if (info.isFile()) files[path.split("\\").join("/")] = `${info.mtimeMs} ${await readFile(join(dir, path), "utf8")}`
  }
  return files
}

async function hamur(...args: string[]): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = []
  const err: string[] = []
  const io: Io = { out: (line) => out.push(line), err: (line) => err.push(line) }
  return { code: await run(args, io), out, err }
}

test("hamur migrate qwik-city writes hamur-migration.md and nothing else", async () => {
  const dir = await copy()
  const before = await contents(dir)
  const { code, out, err } = await hamur("migrate", "qwik-city", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out[0]).toMatch(SUMMARY)
  expect(out.slice(1)).toEqual(["Wrote hamur-migration.md"])
  const report = await readFile(join(dir, "hamur-migration.md"), "utf8")
  expect(report).toStartWith("# Migration report: Qwik City\n")
  for (const row of [
    "| `src/routes/**/index.{tsx,jsx}` | `app/pages/blog/[slug]/index.tsx` | same | `src/routes/blog/[slug]/index.tsx:1` | yes | – |",
    '| `routeLoader$` | `defineHandler({ method: "GET" })`, `reads`, `useData` | same | `src/routes/blog/[slug]/index.tsx:2` | yes | its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page |',
    "| `src/routes/**/layout.{tsx,jsx}` | `app/pages/docs.tsx` | same | `src/routes/docs/layout.tsx:1` | yes | – |",
    "| `src/routes/**/index.mdx` | `app/pages/docs/index.mdx` | same | `src/routes/docs/index.mdx:1` | yes | – |",
    "| `src/root.tsx` | `app/app.tsx` | manual | `src/root.tsx:1` | no |",
    "| `src/entry.*` | `delete src/entry.ssr.tsx` | same | `src/entry.ssr.tsx:1` | yes | removed: the core renders; `containerAttributes` of `renderToStream` is `app.head.htmlAttrs` in the new `hamur.config.ts` |",
  ]) {
    expect(report).toContain(row)
  }
  const after = await contents(dir)
  delete after["hamur-migration.md"]
  expect(after).toEqual(before)
})

test("a Qwik 1 app is refused with the migrate-v2 line before anything is read, and an app with no router fails", async () => {
  const old = await mkdtemp(join(tmpdir(), "hamur-migrate-qwik-city-old-"))
  made.push(old)
  await writeFile(join(old, "package.json"), '{ "dependencies": { "@builder.io/qwik-city": "1.19.2" } }\n')
  const refused = await hamur("migrate", "qwik-city", old)
  expect(refused.code).toBe(1)
  expect(refused.err[0]).toStartWith(
    `error: HAMUR_E0260 ${old} is a Qwik 1 app (@builder.io/qwik-city); move it to Qwik 2 first with bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2, then run hamur migrate qwik-city again\n`,
  )
  expect(await readdir(old)).toEqual(["package.json"])
  const empty = await mkdtemp(join(tmpdir(), "hamur-migrate-qwik-city-empty-"))
  made.push(empty)
  const missing = await hamur("migrate", "qwik-city", empty)
  expect(missing.code).toBe(1)
  expect(missing.err[0]).toStartWith(
    `error: HAMUR_E0201 ${empty} has no "@qwik.dev/router" in package.json; is it a Qwik Router app?\n`,
  )
  expect(await readdir(empty)).toEqual([])
})

test("--write --dry-run prints a unified diff and writes nothing", async () => {
  const dir = await copy()
  const before = await contents(dir)
  const { code, out } = await hamur("migrate", "qwik-city", dir, "--write", "--dry-run")
  expect(code).toBe(0)
  expect(out).toEqual(
    expect.arrayContaining([
      "--- src/routes/layout.tsx",
      "+++ app/layouts/default.tsx",
      '-import { Hello } from "~/components/hello";',
      '+import { Hello } from "#app/components/hello";',
      "--- src/entry.ssr.tsx",
      "+++ /dev/null",
      "--- /dev/null",
      "+++ server/index.ts",
      '+export { loadBlogSlug } from "./pages/blog/[slug]/index.ts";',
    ]),
  )
  expect(out.at(-2)).toMatch(/^would hamur migrate qwik-city: /)
  expect(out.at(-1)).toMatch(/^would rewrite 13 files, move 13, delete 1; \d+ uses are left to do$/)
  expect(await contents(dir)).toEqual(before)
})

test("the migrated copy builds, and /, /docs (the MDX page), /blog/hello and the endpoint answer", async () => {
  const app = await buildFixture("migrate-qwik-city-in", {
    framework: "qwik",
    prepare: async (root) => {
      const { code, err } = await hamur("migrate", "qwik-city", root, "--write")
      expect([code, err]).toEqual([0, []])
      await writeFile(
        join(root, "hamur.config.ts"),
        'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({ framework: "qwik", preset: "bun" }));\n',
      )
    },
  })
  const text = (html: string) => html.replace(/<!--.*?-->/g, "")
  try {
    const home = await app.fetch("/", { headers: { accept: "text/html" } })
    expect(home.status).toBe(200)
    const html = text(await home.text())
    expect(html).toContain("Welcome to the Qwik City app")
    expect(html).toContain("Hello, layout")
    expect(html).toContain('href="/docs"')
    const docs = await app.fetch("/docs", { headers: { accept: "text/html" } })
    expect(docs.status).toBe(200)
    const mdx = text(await docs.text())
    expect(mdx).toMatch(/<h1\b[^>]*>Docs<\/h1>/)
    expect(mdx).toContain("Hello, mdx")
    const post = await app.fetch("/blog/hello", { headers: { accept: "text/html" } })
    expect(post.status).toBe(200)
    const body = text(await post.text())
    expect(body).toContain("Post hello")
    expect(body).toContain("read by the loader")
    expect(body).toContain("<title>A post</title>")
    expect(await app.json("/api/hello")).toEqual({ greeting: "hello from the endpoint" })
  } finally {
    await app.close()
  }
}, 120_000)
