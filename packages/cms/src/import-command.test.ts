import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { archiveOf } from "../tests/archive.ts"
import { FOLDER, writeFolder } from "../tests/markdown-folder.ts"
import { importSite, type ImportCommand } from "./import-command.ts"

const file = join(import.meta.dir, "../tests/fixtures/wordpress.xml")

async function run(given: Partial<ImportCommand> = {}): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = []
  const command = { format: "wxr", file, to: "https://new.example.com", token: "t-1", ...given }
  const code = await importSite({ ...command, out: (line) => void lines.push(line) }, "/admin")
  return { code, lines }
}

test("a dry run needs the file alone", async () => {
  const lines: string[] = []
  const out = (line: string) => void lines.push(line)
  expect(await importSite({ format: "wxr", file, dryRun: true, map: ["post=articles"], out }, "/admin")).toBe(0)
  expect(lines[0]).toBe("articles: 2 published, 1 scheduled, 2 as drafts, 1 in the trash")
  expect(lines.at(-1)).toBe("would import 6 articles, 3 pages, 2 media; 1 shortcode left as text")
})

test("says which options it needs, and which have another form", async () => {
  const needs =
    "hamur cms import needs wxr <file>, markdown <folder> or archive <file>, --to <site URL> and --token <access token>; with --dry-run the file or the folder alone"
  for (const given of [{ format: "csv" }, { file: "" }, { token: "" }, { to: "new.example.com" }])
    await expect(run(given)).rejects.toThrow(needs)
  const map = "hamur cms import --map takes <type>=<collection>, such as post=articles"
  await expect(run({ map: ["post"] })).rejects.toThrow(`${map} (got "post")`)
  await expect(run({ map: ["post=a b"] })).rejects.toThrow(`${map} (got "post=a b")`)
  await expect(run({ map: ["attachment=files"] })).rejects.toThrow("takes a type but attachment")
  for (const path of ["posts=blog", "posts=//blog", "posts=/a?b", "=/blog"])
    await expect(run({ path: [path] })).rejects.toThrow(
      `hamur cms import --path takes <collection>=<path>, such as posts=/blog (got "${path}")`,
    )
  await expect(run({ file: "/nowhere.xml" })).rejects.toThrow("hamur cms import: /nowhere.xml is not there")
})

test("reads a folder of Markdown and an archive, each with the options that are for it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cms-import-"))
  try {
    await writeFolder(dir, FOLDER)
    const archive = join(dir, "site.tar.gz")
    const row = { collection: "posts", id: "a", path: "/a", status: "published", data: { title: "A" }, body: null }
    await Bun.write(archive, await archiveOf({ tables: { cms_entries: [row] } }))
    const markdown = { format: "markdown", file: dir, dryRun: true }
    const last = async (given: Partial<ImportCommand>) => (await run(given)).lines.at(-1)
    expect(await last(markdown)).toBe("would import 1 pages, 4 posts, 1 media")
    expect(await last({ ...markdown, map: ["posts=articles"] })).toBe("would import 1 pages, 4 articles, 1 media")
    expect(await last({ ...markdown, collection: "notes" })).toBe("would import 5 notes, 1 media")
    expect(await last({ format: "archive", file: archive, dryRun: true })).toBe("would import 1 posts, 0 media")

    await expect(run({ ...markdown, file: archive })).rejects.toThrow(
      "is no folder; markdown reads a folder of .md files",
    )
    for (const format of ["wxr", "archive"])
      await expect(run({ format, file: dir, dryRun: true })).rejects.toThrow("is no file")
    await expect(run({ ...markdown, map: ["blog"] })).rejects.toThrow(
      'hamur cms import --map takes <folder>=<collection>, such as blog=posts (got "blog")',
    )
    for (const collection of ["a b", ""])
      await expect(run({ ...markdown, collection })).rejects.toThrow("--collection takes a collection")
    await expect(run({ collection: "posts" })).rejects.toThrow("--collection takes a collection, and only for markdown")
    for (const given of [{ map: ["a=b"] }, { path: ["a=/b"] }])
      await expect(run({ format: "archive", file: archive, ...given })).rejects.toThrow("takes no value for an archive")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("an error writes the control characters of the file out", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cms-import-"))
  try {
    const bad = join(dir, "bad.xml")
    await Bun.write(bad, "<rss></rss\u009b2J\n>")
    const message = await run({ file: bad }).then(
      () => "resolved",
      (error: Error) => error.message,
    )
    expect(message).toContain("</rss\\u009b2J> ends an element that is not open")
    expect(message).not.toContain("\u009b")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("sends no token over plain http but to this machine, and stops at a token the site refuses", async () => {
  await expect(run({ to: "http://new.example.com" })).rejects.toThrow(
    "hamur cms import: http://new.example.com is not https; an access token is sent over plain http only to localhost, 127.0.0.1 and [::1]",
  )
  const calls: string[] = []
  await using server = Bun.serve({
    port: 0,
    fetch(request) {
      calls.push(`${request.method} ${new URL(request.url).pathname} ${request.headers.get("authorization")}`)
      return Response.json({ message: "Unauthorized" }, { status: 401 })
    },
  })
  const origin = `http://localhost:${server.port}`
  await expect(run({ to: `${origin}/app/` })).rejects.toThrow(`hamur cms import: ${origin} answered 401: Unauthorized`)
  expect(calls).toEqual(["GET /app/admin/api/collections Bearer t-1"])
})
