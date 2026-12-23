import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { astro } from "./astro.ts"
import { planApp } from "./engine.ts"
import type { MigrationRow } from "./types.ts"

const PAGE = "apps/web/content/15.3-migrating-from-astro.md"
const page = await Bun.file(join(import.meta.dir, "../../../../..", PAGE)).text()
const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-astro-"))
  made.push(dir)
  const all = { "package.json": '{ "dependencies": { "astro": "^5.0.0" } }\n', ...files }
  for (const [path, text] of Object.entries(all)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

interface PageRow {
  line: number
  astro: string
  hamur: string
  /** In a table whose columns are Astro, then Hamur. */
  mapping: boolean
}

function pageRows(): PageRow[] {
  const rows: PageRow[] = []
  let header: string[] | undefined
  page.split("\n").forEach((text, index) => {
    if (!text.startsWith("|")) {
      header = undefined
      return
    }
    const cells = text
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim())
    if (!header) header = cells
    else if (!/^:?-+:?$/.test(cells[0]!))
      rows.push({
        line: index + 1,
        astro: cells[0]!,
        hamur: cells[1] ?? "",
        mapping: header[0]!.startsWith("Astro") && (header[1] ?? "").startsWith("Hamur"),
      })
  })
  return rows
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1]!)
/** A Astro cell that is only names, such as "`goto`, `invalidate`"; a cell with prose around them describes a case, not the name. */
const ONLY_NAMES = /^`[^`]+`(?:(?:,\s+and\s+|,\s*|\s+and\s+)`[^`]+`)*$/

/** The name a code span of a Astro cell stands for: `invalidateAll()` is `invalidateAll`. */
function nameOf(span: string): string {
  const call = /^([\w$.@/-]+)\(([\w$?,.\s]*)\)$/.exec(span)
  return call ? call[1]! : span
}

function nameOfRow(row: MigrationRow): string {
  const { match } = row
  switch (match.kind) {
    case "import":
      return match.name ?? match.from
    case "element":
      return `<${match.name}>`
    case "config":
      return match.key
    case "file":
      return match.glob
    case "directive":
      return JSON.stringify(match.name)
    default:
      return match.name
  }
}

function agrees(row: MigrationRow, hamur: string, name: string): boolean {
  const none = /^none\b/i.test(hamur)
  if (row.status === "none" || none) return row.status === "none" && none
  const target = /`([^`]+)`/.exec(row.hamur)?.[1] ?? row.hamur
  return hamur.includes(target) || (target === name && /^(?:the )?same\b/i.test(hamur))
}

test(`every row of ${PAGE} that names an Astro name of the table agrees with it`, () => {
  const disagreements: string[] = []
  for (const row of pageRows().filter((candidate) => candidate.mapping && ONLY_NAMES.test(candidate.astro))) {
    for (const name of spans(row.astro).map(nameOf)) {
      const named = astro.rows.filter((candidate) => nameOfRow(candidate) === name)
      if (named.length && !named.some((candidate) => agrees(candidate, row.hamur, name))) {
        disagreements.push(
          `${PAGE}:${row.line} ${name}: the page says "${row.hamur}", cli/migrate/astro.ts says ${[...new Set(named.map((candidate) => `${candidate.status} ${candidate.hamur}`))].join(" or ")}`,
        )
      }
    }
  }
  expect(disagreements).toEqual([])
})

test(`every name of the table is in a table of ${PAGE}`, () => {
  const named = pageRows().flatMap((row) => spans(row.astro).map(nameOf))
  const missing = [...new Set(astro.rows.map(nameOfRow))].filter((name) => !named.includes(name))
  expect(missing).toEqual([])
})

test("a row has the fields its status needs", () => {
  for (const row of astro.rows) {
    const at = `${row.match.kind} ${nameOfRow(row)}`
    if (row.status !== "same") expect(`${at}: ${typeof row.note}`).toBe(`${at}: string`)
    if (row.status === "none") expect(`${at}: ${row.hamur} ${row.rewrite === undefined}`).toBe(`${at}: – true`)
    if (row.note !== undefined) expect(`${at}: ${row.note.endsWith(".")}`).toBe(`${at}: false`)
    if (row.status === "same") expect(`${at}: ${row.rewrite !== undefined}`).toBe(`${at}: true`)
  }
})

const files = (...paths: string[]) => Object.fromEntries(paths.map((path) => [path, ""]))
const created = (changes: Array<{ path: string; after: string }>) =>
  Object.fromEntries(changes.map((change) => [change.path, change.after]))

test("an endpoint becomes one raw handler for each method, with the route of its file", async () => {
  const dir = await tree({
    "src/pages/api/items/[id].ts":
      'import type { APIRoute } from "astro";\n\nexport const GET: APIRoute = ({ params }) => {\n  return Response.json({ id: params.id });\n};\n\nexport async function DELETE({ params, request }) {\n  return new Response(params.id + request.method);\n}\n',
    "src/pages/files/[...path].ts":
      "export const GET = ({ params }) => {\n  return new Response(String(params.path));\n};\n",
    "src/pages/rss.xml.ts": "export const GET = ({ url }) => {\n  return new Response(url.pathname);\n};\n",
    "src/pages/api/index.js": "export function GET() {\n  return new Response('x');\n}\n",
  })
  const { changes } = await planApp(dir, astro)
  const written = created(changes)
  expect(written["server/routes/api/items/[id].ts"]).toBe(
    [
      'import { defineHandler } from "hamur/server";',
      "",
      "const GET = ({ params }) => {",
      "  return Response.json({ id: params.id });",
      "};",
      "",
      "export const getApiItemsId = defineHandler({",
      '  route: "/api/items/:id",',
      '  method: "GET",',
      "  raw: true,",
      "  handler: (_, { event }) => GET({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
      "async function DELETE({ params, request }) {",
      "  return new Response(params.id + request.method);",
      "}",
      "",
      "export const deleteApiItemsId = defineHandler({",
      '  route: "/api/items/:id",',
      '  method: "DELETE",',
      "  raw: true,",
      "  handler: (_, { event }) => DELETE({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
    ].join("\n"),
  )
  expect(written["server/routes/files/[...path].ts"]).toContain('route: "/files/**:path"')
  expect(written["server/routes/rss.xml.ts"]).toContain('route: "/rss.xml"')
  expect(written["server/routes/rss.xml.ts"]).toContain("export const getRssXml = defineHandler({")
  expect(written["server/routes/api/index.ts"]).toContain('route: "/api"')
  expect(written["server/index.ts"]).toBe(
    [
      'export { getApi } from "./routes/api/index.ts";',
      'export { deleteApiItemsId } from "./routes/api/items/[id].ts";',
      'export { getApiItemsId } from "./routes/api/items/[id].ts";',
      'export { getFilesPath } from "./routes/files/[...path].ts";',
      'export { getRssXml } from "./routes/rss.xml.ts";',
      "",
    ].join("\n"),
  )
  expect(changes.some((change) => change.path.startsWith("src/"))).toBe(false)
})

test("an endpoint that reads more than params, url and request, uses a name of astro, or has no route is left with its reason", async () => {
  const dir = await tree({
    "src/pages/a.ts": "export const GET = ({ cookies }) => {\n  return new Response(cookies.get('x')?.value);\n};\n",
    "src/pages/b.ts":
      'import { getCollection } from "astro:content";\n\nexport const GET = async () => {\n  return Response.json(await getCollection("blog"));\n};\n',
    "src/pages/c.ts": "export const ALL = () => new Response('x');\n",
    "src/pages/_d.ts": "export const GET = () => {\n  return new Response('x');\n};\n",
    "src/pages/post-[id].ts": "export const GET = () => {\n  return new Response('x');\n};\n",
    "src/pages/e.ts": "export const prerender = false;\n",
  })
  const { migration, changes } = await planApp(dir, astro)
  expect(changes).toEqual([])
  const notes = migration.uses.filter((use) => use.source === "src/pages/*.ts").map((use) => `${use.path}: ${use.note}`)
  expect(notes).toEqual([
    "src/pages/_d.ts: is not a route: Astro skips a file or folder whose name starts with `_`",
    "src/pages/a.ts: `GET` reads `cookies` of the event; read the request from `event` in a handler by hand",
    "src/pages/b.ts: `GET` uses `getCollection` of `astro:content`; move it to a handler by hand",
    'src/pages/c.ts: exports `ALL`; write a handler with `method: "*"` by hand',
    "src/pages/e.ts: exports none of `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` and `OPTIONS`",
    "src/pages/post-[id].ts: the file or folder name is not a route Hamur can write; write `defineHandler({ route, method, raw: true })` by hand",
  ])
})

test(".astro pages, layouts and components are reported manual and never moved", async () => {
  const dir = await tree(
    files(
      "src/pages/index.astro",
      "src/pages/blog/[slug].astro",
      "src/pages/404.astro",
      "src/pages/500.astro",
      "src/layouts/Base.astro",
      "src/components/Card.astro",
      "src/content/blog/a.ts",
      "src/middleware.ts",
    ),
  )
  const { migration, changes } = await planApp(dir, astro)
  expect(changes).toEqual([])
  const rows = migration.uses.map((use) => `${use.path} ${use.source} ${use.status} ${use.rewrite}`)
  expect(rows).toEqual(
    expect.arrayContaining([
      "src/pages/index.astro src/pages/*.astro manual false",
      "src/pages/blog/[slug].astro src/pages/**/*.astro manual false",
      "src/pages/404.astro src/pages/404.astro manual false",
      "src/pages/500.astro src/pages/500.astro manual false",
      "src/layouts/Base.astro src/layouts/** manual false",
      "src/components/Card.astro src/components/** manual false",
      "src/content/blog/a.ts src/content/** manual false",
      "src/middleware.ts src/middleware.ts manual false",
    ]),
  )
})

test("the Astro global, a client directive and an astro: import are reported with their line", async () => {
  const dir = await tree({
    "src/pages/blog/[slug].astro":
      '---\nimport { getCollection } from "astro:content";\nimport { Image } from "astro:assets";\n\nexport const getStaticPaths = async () => [];\nconst { slug } = Astro.params;\nconst here = Astro.url.pathname + Astro.request.method;\n---\n<Image src="a.png" alt="" />\n<Counter client:visible />\n<Map client:only="react" />\n<Chat server:defer />\n',
  })
  const { migration } = await planApp(dir, astro)
  const rows = migration.uses.map((use) => `${use.source} ${use.status} ${use.lines.join(",")}`)
  expect(rows).toEqual(
    expect.arrayContaining([
      "getCollection manual 2",
      "Image manual 3",
      "getStaticPaths manual 5",
      "Astro.params manual 6",
      "Astro.url manual 7",
      "Astro.request manual 7",
      "client:visible manual 10",
      "client:only manual 11",
      "server:defer manual 12",
    ]),
  )
})

test("a name of the Astro global, an attribute or an import inside a string, a comment or a style is not a use", async () => {
  const dir = await tree({
    "src/pages/x.astro":
      '---\nconst text = "Astro.params client:load";\n// Astro.url\n---\n<!-- <A client:load /> -->\n<style>\n  .a { content: "client:idle"; }\n</style>\n<p>{text}</p>\n',
  })
  const { migration } = await planApp(dir, astro)
  expect(migration.uses.filter((use) => use.path === "src/pages/x.astro").map((use) => use.source)).toEqual([
    "src/pages/*.astro",
  ])
})

test("an endpoint that is an arrow function with an expression for its body is rewritten", async () => {
  const dir = await tree({
    "src/pages/a.ts":
      'import type { APIRoute } from "astro";\n\nexport const GET: APIRoute = ({ params }) =>\n  Response.json(\n    { id: params.id },\n    { status: 200 },\n  )\n\nexport const prerender = false\nexport const DELETE = () => new Response(null, { status: 204 });\n',
  })
  const { changes } = await planApp(dir, astro)
  expect(changes.find((change) => change.to === "server/routes/a.ts")?.after).toBe(
    [
      'import { defineHandler } from "hamur/server";',
      "",
      "const GET = ({ params }) =>",
      "  Response.json(",
      "    { id: params.id },",
      "    { status: 200 },",
      "  )",
      "",
      "export const getA = defineHandler({",
      '  route: "/a",',
      '  method: "GET",',
      "  raw: true,",
      "  handler: (_, { event }) => GET({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
      "const DELETE = () => new Response(null, { status: 204 });",
      "",
      "export const deleteA = defineHandler({",
      '  route: "/a",',
      '  method: "DELETE",',
      "  raw: true,",
      "  handler: (_, { event }) => DELETE({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
    ].join("\n"),
  )
})

test("an endpoint that is not a function written in place names its method once", async () => {
  const dir = await tree({ "src/pages/a.ts": "export const GET = make();\n" })
  const { migration } = await planApp(dir, astro)
  expect(migration.uses.find((use) => use.source === "src/pages/*.ts")?.note).toBe(
    "`GET` is not a function written in place; move it to a handler by hand",
  )
})
